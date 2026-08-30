import { connectDB } from "@/lib/mongodb"
import Friendship from "@/models/Friendship"
import User from "@/models/User"
import { pusherServer } from "@/lib/pusher"

export const dynamic = "force-dynamic"

/* ─── GET /api/friends?userId=xxx ───
   Returns { friends, incoming, outgoing } each with populated user info */
export async function GET(req) {
  try {
    await connectDB()
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get("userId")

    if (!userId || userId === "undefined") {
      return Response.json({ error: "Missing userId" }, { status: 400 })
    }

    const uid = userId

    // Accepted friends (either direction)
    const accepted = await Friendship.find({
      $or: [
        { userId: uid, status: "accepted" },
        { friendId: uid, status: "accepted" },
      ],
    })
      .populate("userId friendId", "displayName username avatarUrl")
      .lean()
      .sort({ updatedAt: -1 })

    const friends = accepted.map((f) => {
      const other = String(f.userId) === String(uid) ? f.friendId : f.userId
      return { ...other, _id: other._id, tier: f.tier, friendshipId: f._id, createdAt: f.createdAt }
    })

    // Incoming requests (where I am the friendId)
    const incoming = await Friendship.find({
      friendId: uid,
      status: "pending",
    })
      .populate("userId", "displayName username avatarUrl")
      .lean()
      .sort({ createdAt: -1 })
      .map((f) => ({ ...f.userId, _id: f.userId._id, friendshipId: f._id, createdAt: f.createdAt }))

    // Outgoing requests (where I am the userId)
    const outgoing = await Friendship.find({
      userId: uid,
      status: "pending",
    })
      .populate("friendId", "displayName username avatarUrl")
      .lean()
      .sort({ createdAt: -1 })
      .map((f) => ({ ...f.friendId, _id: f.friendId._id, friendshipId: f._id, createdAt: f.createdAt }))

    return Response.json({ friends, incoming, outgoing })
  } catch (error) {
    console.error("GET /api/friends failed:", error)
    return Response.json({ error: error?.message || "Internal server error" }, { status: 500 })
  }
}

/* ─── POST /api/friends/request ───
   Send a friend request */
export async function POST(req) {
  try {
    await connectDB()
    const body = await req.json()
    const { action, userId, targetId, tier } = body

    if (!userId || !targetId) {
      return Response.json({ error: "userId and targetId are required" }, { status: 400 })
    }

    if (String(userId) === String(targetId)) {
      return Response.json({ error: "You cannot add yourself" }, { status: 400 })
    }

    // --- Send friend request ---
    if (action === "request") {
      // Check if any friendship already exists (either direction)
      const existing = await Friendship.findOne({
        $or: [
          { userId, friendId: targetId },
          { userId: targetId, friendId: userId },
        ],
      }).lean()

      if (existing) {
        if (existing.status === "accepted") {
          return Response.json({ success: true, message: "Already friends" })
        }
        if (existing.status === "pending") {
          return Response.json({ success: true, message: "Request already pending" })
        }
        if (existing.status === "declined") {
          // Re-send by updating the existing record
          existing.status = "pending"
          existing.requestedBy = userId
          existing.tier = "friends"
          await Friendship.findByIdAndUpdate(existing._id, { $set: { status: "pending", requestedBy: userId, tier: "friends" } })
        }
      } else {
        await Friendship.create({
          userId,
          friendId: targetId,
          tier: tier || "friends",
          status: "pending",
          requestedBy: userId,
        })
      }

      // Notify the target user
      if (pusherServer) {
        const requester = await User.findById(userId).select("displayName username").lean()
        try {
          await pusherServer.trigger(`friends-${targetId}`, "friend:request", {
            requesterId: userId,
            displayName: requester?.displayName || requester?.username || "Someone",
            timestamp: new Date(),
          })
        } catch (e) {
          console.error("Pusher friend:request trigger failed:", e)
        }
      }

      return Response.json({ success: true, message: "Friend request sent" })
    }

    // --- Accept / Decline ---
    if (action === "respond") {
      const { accept } = body
      // Find the pending request where targetId sent to userId
      const friendship = await Friendship.findOne({
        friendId: userId,
        userId: targetId,
        status: "pending",
      })

      if (!friendship) {
        return Response.json({ error: "No pending request found" }, { status: 404 })
      }

      if (accept) {
        friendship.status = "accepted"
        await friendship.save()

        // Notify the requester
        if (pusherServer) {
          const accepter = await User.findById(userId).select("displayName username").lean()
          try {
            await pusherServer.trigger(`friends-${targetId}`, "friend:accept", {
              friendId: userId,
              displayName: accepter?.displayName || accepter?.username || "Someone",
              timestamp: new Date(),
            })
          } catch (e) {
            console.error("Pusher friend:accept trigger failed:", e)
          }
        }

        return Response.json({ success: true, message: "Friend request accepted" })
      } else {
        friendship.status = "declined"
        await friendship.save()
        return Response.json({ success: true, message: "Friend request declined" })
      }
    }

    return Response.json({ error: "Unknown action. Use action: 'request' or 'respond'" }, { status: 400 })
  } catch (error) {
    console.error("POST /api/friends failed:", error)
    return Response.json({ error: error?.message || "Internal server error" }, { status: 500 })
  }
}

/* ─── PATCH /api/friends ───
   Change tier */
export async function PATCH(req) {
  try {
    await connectDB()
    const body = await req.json()
    const { userId, friendId, tier } = body

    if (!userId || !friendId || !tier) {
      return Response.json({ error: "userId, friendId, and tier are required" }, { status: 400 })
    }

    if (!["inner_circle", "friends", "acquaintances"].includes(tier)) {
      return Response.json({ error: "Invalid tier" }, { status: 400 })
    }

    const result = await Friendship.findOneAndUpdate(
      {
        $or: [
          { userId, friendId, status: "accepted" },
          { userId: friendId, friendId: userId, status: "accepted" },
        ],
      },
      { $set: { tier } },
      { new: true }
    )

    if (!result) {
      return Response.json({ error: "Friendship not found" }, { status: 404 })
    }

    return Response.json({ success: true, tier })
  } catch (error) {
    console.error("PATCH /api/friends failed:", error)
    return Response.json({ error: error?.message || "Internal server error" }, { status: 500 })
  }
}

/* ─── DELETE /api/friends ───
   Unfriend / cancel request */
export async function DELETE(req) {
  try {
    await connectDB()
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get("userId")
    const friendId = searchParams.get("friendId")

    if (!userId || !friendId) {
      return Response.json({ error: "userId and friendId are required" }, { status: 400 })
    }

    await Friendship.deleteOne({
      $or: [
        { userId, friendId },
        { userId: friendId, friendId: userId },
      ],
    })

    return Response.json({ success: true, message: "Friendship removed" })
  } catch (error) {
    console.error("DELETE /api/friends failed:", error)
    return Response.json({ error: error?.message || "Internal server error" }, { status: 500 })
  }
}
