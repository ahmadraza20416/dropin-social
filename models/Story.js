import mongoose from "mongoose"

const StoryViewerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  viewedAt: { type: Date, default: Date.now },
}, { _id: false })

const StorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    mediaType: {
      type: String,
      enum: ["text", "image"],
      required: true,
    },
    text: { type: String, maxLength: 300 },
    imageBase64: { type: String },
    bgColor: { type: String, default: "from-brand-500 to-teal-400" },
    viewers: [StoryViewerSchema],
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    },
  },
  { timestamps: true }
)

StorySchema.index({ userId: 1, createdAt: -1 })
StorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export default mongoose.models.Story || mongoose.model("Story", StorySchema)
