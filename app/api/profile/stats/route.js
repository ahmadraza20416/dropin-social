import { connectDB } from "@/lib/mongodb"
import mongoose from "mongoose"
import User from "@/models/User"
import Hangout from "@/models/Hangout"
import Signal from "@/models/Signal"
import Friendship from "@/models/Friendship"
import { Rating } from "@/models/System"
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

    const [user, hangoutCount, activeSignals, friendCount, ratings, publicProfile] =
      await Promise.all([
        User.findById(userId).select("communityRating totalPublicHangouts").lean(),
        Hangout.countDocuments({ members: userId, endedAt: { $ne: null } }),
        Signal.countDocuments({ userId, status: "active", expiresAt: { $gt: new Date() } }),
        Friendship.countDocuments({ userId, status: "accepted" }),
        Rating.aggregate([
          { $match: { toUserId: new mongoose.Types.ObjectId(userId) } },
          { $group: { _id: null, avg: { $avg: "$score" }, count: { $sum: 1 } } },
        ]),
        PublicProfile.findOne({ userId }).select("privacyBlurKm").lean(),
      ])

    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 })
    }

    const ratingAvg = ratings[0]?.avg
      ? Math.round(ratings[0].avg * 10) / 10
      : user.communityRating || 5.0

    return Response.json({
      stats: {
        hangouts: hangoutCount,
        rating: ratingAvg,
        ratingCount: ratings[0]?.count || 0,
        friends: friendCount,
        activeSignals,
        publicHangouts: user.totalPublicHangouts || 0,
        privacyBlurKm: publicProfile?.privacyBlurKm ?? 0.4,
      },
    })
  } catch (error) {
    console.error("GET /api/profile/stats failed:", error)
    return Response.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    )
  }
}
