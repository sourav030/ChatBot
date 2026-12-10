import mongoose from "mongoose";

// Citation badge attached to an assistant response
const sourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    score: { type: String },
  },
  { _id: false }
);

// Metadata for files attached to a user message
const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    size: { type: Number },
    type: { type: String },
  },
  { _id: false }
);

// Individual message turn stored inside a conversation
const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    sources: {
      type: [sourceSchema],
      default: [],
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

/**
 * Stores a user's conversation thread and its ordered messages for persistence and memory.
 */
const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: "New conversation",
      trim: true,
      maxlength: 120,
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Conversation = mongoose.model("Conversation", conversationSchema);
export default Conversation;
