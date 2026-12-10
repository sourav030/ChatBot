import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { uploadPdfMiddleware } from "../middleware/upload.js";
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  sendMessage,
  uploadPdfHandler,
} from "../controller/chatController.js";

const router = express.Router();

// Conversation management routes (all require a valid JWT)
router.get("/conversations", requireAuth, listConversations);
router.post("/conversations", requireAuth, createConversation);
router.get("/conversations/:id", requireAuth, getConversation);
router.delete("/conversations/:id", requireAuth, deleteConversation);

// RAG chat endpoint and PDF upload/indexing endpoint
router.post("/chat", requireAuth, sendMessage);
router.post("/uploadpdf", requireAuth, uploadPdfMiddleware, uploadPdfHandler);

export default router;
