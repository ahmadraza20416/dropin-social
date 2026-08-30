import { connectDB } from "@/lib/mongodb"
import User from "@/models/User"
import Signal from "@/models/Signal"
import { haversine } from "@/lib/geo"

export async function GET(req, { params }) {
  try {
    await connectDB()
    const { userId } = params
    const { searchParams } = new URL(req.url)
    const lat = parseFloat(searchParams.get("lat"))
    const lng = parseFloat(searchParams.get("lng"))

    const user = await User.findById(userId).select("displayName avatarUrl isIdVerified communityRating totalPublicHangouts bio currentVibe lastActive updatedAt createdAt")

    if (!user) return Response.json({ error: "User not found" }, { status: 404 })

    // Check if user has an active signal
    const signal = await Signal.findOne({ userId, status: 'active', expiresAt: { $gt: new Date() } })

    // Distance from requester (only when an active signal exists — never expose locations without one)
    let distanceKm = null
    if (signal && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      const sLat = signal.location?.coordinates?.[1]
      const sLng = signal.location?.coordinates?.[0]
      if (sLat !== undefined && sLng !== undefined) {
        distanceKm = Math.round(haversine(lat, lng, sLat, sLng) * 10) / 10
      }
    }

    return Response.json({
      user: {
        ...user._doc,
        currentVibe: signal?.vibe || user.currentVibe || 'anything',
        isActive: signal ? true : false,
        distanceKm,
      }
    })
  } catch (err) {
    console.error(err)
    return Response.json({ error: "Internal server error" }, { status: 500 })
  }
}
