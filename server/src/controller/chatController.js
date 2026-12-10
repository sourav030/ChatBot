import {
  createUserConversation,
  deleteUserConversation,
  getUserConversationById,
  getUserConversations,
  processChatMessage,
  processPdfUpload,
} from "../service/chatService.js";

/**
 * Handles GET /api/conversations: returns all saved conversations for the signed-in user.
 */
export async function listConversations(req, res) {
  try {
    const conversations = await getUserConversations(req.user.id);
    return res.status(200).json({ conversations });
  } catch (error) {
    console.error("Error listing conversations:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Failed to load conversations" });
  }
}

/**
 * Handles POST /api/conversations: creates a new empty conversation for the user.
 */
export async function createConversation(req, res) {
  try {
    const conversation = await createUserConversation(
      req.user.id,
      req.body?.title
    );
    return res.status(201).json({ conversation });
  } catch (error) {
    console.error("Error creating conversation:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Failed to create conversation" });
  }
}

/**
 * Handles GET /api/conversations/:id: returns the full message history for one conversation.
 */
export async function getConversation(req, res) {
  try {
    const conversation = await getUserConversationById(
      req.user.id,
      req.params.id
    );
    return res.status(200).json({ conversation });
  } catch (error) {
    console.error("Error fetching conversation:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Failed to load conversation" });
  }
}

/**
 * Handles DELETE /api/conversations/:id: deletes a conversation owned by the user.
 */
export async function deleteConversation(req, res) {
  try {
    await deleteUserConversation(req.user.id, req.params.id);
    return res.status(200).json({ message: "Conversation deleted" });
  } catch (error) {
    console.error("Error deleting conversation:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Failed to delete conversation" });
  }
}

/**
 * Handles POST /api/chat: validates the user's message and returns the AI response.
 */
export async function sendMessage(req, res) {
  const { message, conversationId, attachments = [] } = req.body || {};
  if (!message || typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Message is required" });
  }

  try {
    const result = await processChatMessage({
      userId: req.user.id,
      message,
      conversationId,
      attachments,
    });
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error generating response:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Server error" });
  }
}

/**
 * Handles POST /api/uploadpdf: indexes the uploaded PDF into the user's vector collection.
 */
export async function uploadPdfHandler(req, res) {
  try {
    const result = await processPdfUpload({
      userId: req.user.id,
      file: req.file,
      conversationId: req.body?.conversationId,
    });
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error processing PDF upload:", error);
    return res
      .status(error.statusCode || 500)
      .json({ error: error?.message || "Failed to process PDF" });
  }
}
