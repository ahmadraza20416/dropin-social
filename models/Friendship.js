import mongoose from "mongoose"

const FriendshipSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    friendId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    tier: {
      type: String,
      enum: ["inner_circle", "friends", "acquaintances"],
      default: "friends",
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined"],
      default: "accepted",
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
)

// Ensure uniqueness per pair (regardless of direction)
FriendshipSchema.index({ userId: 1, friendId: 1 }, { unique: true })

// Indexes for common queries
FriendshipSchema.index({ status: 1, friendId: 1 })
FriendshipSchema.index({ status: 1, userId: 1 })

export default mongoose.models.Friendship || mongoose.model("Friendship", FriendshipSchema)
