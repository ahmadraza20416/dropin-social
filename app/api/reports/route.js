import { connectDB } from "@/lib/mongodb"
import { Report } from "@/models/System"
import User from "@/models/User"

const REASONS = ["harassment", "fake_location", "fake_profile", "spam", "other"]

export async function POST(req) {
  try {
    await connectDB()
    const body = await req.json()
    const { reporterId, reportedId, reason, description } = body

    if (!reporterId || !reportedId) {
      return Response.json({ error: "reporterId and reportedId are required" }, { status: 400 })
    }

    if (String(reporterId) === String(reportedId)) {
      return Response.json({ error: "You cannot report yourself" }, { status: 400 })
    }

    if (!REASONS.includes(reason)) {
      return Response.json({ error: `reason must be one of: ${REASONS.join(", ")}` }, { status: 400 })
    }

    const reported = await User.findById(reportedId).select("_id").lean()
    if (!reported) {
      return Response.json({ error: "Reported user not found" }, { status: 404 })
    }

    // Debounce duplicate open reports from the same reporter for the same user + reason
    const duplicate = await Report.findOne({
      reporterId,
      reportedId,
      reason,
      status: { $in: ["open", "reviewing"] },
    }).lean()

    if (duplicate) {
      return Response.json({ success: true, duplicate: true, reportId: duplicate._id })
    }

    const report = await Report.create({
      reporterId,
      reportedId,
      reason,
      description: (description || "").slice(0, 500),
      source: "user_report",
      status: "open",
    })

    return Response.json({ success: true, reportId: report._id })
  } catch (error) {
    console.error("POST /api/reports failed:", error)
    return Response.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    )
  }
}
