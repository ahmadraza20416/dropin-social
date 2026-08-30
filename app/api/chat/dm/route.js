import { connectDB } from "@/lib/mongodb"
import ChatRoom from "@/models/ChatRoom"
import Message from "@/models/Message"
import User from "@/models/User"
import { pusherServer } from "@/lib/pusher"

export async function POST(req) {
  try {
    await connectDB()
    const body = await req.json()
    const { userId, otherUserId } = body

    if (!userId || !otherUserId) {
      return Response.json({ error: "userId and otherUserId are required" }, { status: 400 })
    }

    if (String(userId) === String(otherUserId)) {
      return Response.json({ error: "You cannot start a chat with yourself" }, { status: 400 })
    }

    const other = await User.findById(otherUserId).select("displayName username").lean()
    if (!other) {
      return Response.json({ error: "User not found" }, { status: 404 })
    }

    // Find an existing DM between the two users (either direction)
    const existing = await ChatRoom.findOne({
      roomType: "dm",
      members: { $all: [userId, otherUserId], $size: 2 },
    })

    if (existing) {
      return Response.json({ roomId: existing._id, existing: true })
    }

    const room = await ChatRoom.create({
      roomType: "dm",
      members: [userId, otherUserId],
      creatorId: userId,
    })

    await Message.create({
      roomId: room._id,
      senderId: userId,
      msgType: "system",
      content: "Wave sent — say hi!",
    })

    if (pusherServer) {
      try {
        await pusherServer.trigger(`signals-${otherUserId}`, "chat:new", {
          roomId: room._id.toString(),
          initiatorId: userId,
        })
      } catch (pusherErr) {
        console.error("Pusher trigger failed in dm creation:", pusherErr)
      }
    }

    return Response.json({ roomId: room._id, existing: false })
  } catch (error) {
    console.error("POST /api/chat/dm failed:", error)
    return Response.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    )
  }
}
