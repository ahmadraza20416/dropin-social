import { connectDB } from "@/lib/mongodb"
import User from "@/models/User"
import PublicProfile from "@/models/PublicProfile"

export const dynamic = "force-dynamic"

export async function GET(req) {
  try {
    await connectDB()
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get("userId")

    if (!userId || userId === "undefined") {
      return Response.json({ error: "Missing userId" }, { status: 400 })
    }

    const [publicProfile, user] = await Promise.all([
      PublicProfile.findOne({ userId }).select("privacyBlurKm").lean(),
      User.findById(userId).select("notificationPrefs").lean(),
    ])

    return Response.json({
      privacyBlurKm: publicProfile?.privacyBlurKm ?? 0.4,
      notificationPrefs: user?.notificationPrefs || {
        messages: true,
        signals: true,
        friendRequests: true,
        stories: true,
      },
    })
  } catch (error) {
    console.error("GET /api/profile/privacy failed:", error)
    return Response.json({ error: error?.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(req) {
  try {
    await connectDB()
    const body = await req.json()
    const { userId, privacyBlurKm, notificationPrefs } = body

    if (!userId || userId === "undefined") {
      return Response.json({ error: "Missing userId" }, { status: 400 })
    }

    const update = {}

    if (privacyBlurKm !== undefined) {
      const km = parseFloat(privacyBlurKm)
      if (Number.isNaN(km) || km < 0.1 || km > 2) {
        return Response.json({ error: "privacyBlurKm must be between 0.1 and 2" }, { status: 400 })
      }
      update.privacyBlurKm = km
    }

    if (notificationPrefs !== undefined) {
      const { messages, signals, friendRequests, stories } = notificationPrefs
      update.notificationPrefs = {
        messages: messages !== false,
        signals: signals !== false,
        friendRequests: friendRequests !== false,
        stories: stories !== false,
      }
    }

    if (Object.keys(update).length === 0) {
      return Response.json({ error: "Nothing to update" }, { status: 400 })
    }

    if (update.privacyBlurKm !== undefined) {
      await PublicProfile.findOneAndUpdate(
        { userId },
        { $set: { privacyBlurKm: update.privacyBlurKm } },
        { upsert: true, new: true }
      )
    }

    if (update.notificationPrefs) {
      await User.findByIdAndUpdate(userId, { $set: { notificationPrefs: update.notificationPrefs } })
    }

    return Response.json({ success: true, ...update })
  } catch (error) {
    console.error("PATCH /api/profile/privacy failed:", error)
    return Response.json({ error: error?.message || "Internal server error" }, { status: 500 })
  }
}
