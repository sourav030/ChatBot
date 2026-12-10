import mongoose from "mongoose";
import cosineSimilarity from "compute-cosine-similarity";
import Conversation from "../model/Conversation.js";
import { createEmbedding, generateResponse } from "../config/geminiProvider.js";
import {
  chunkText,
  extractTextFromPdf,
  fetchData,
  promptRagPrepared,
} from "../config/rag.js";
import { getUserCollection } from "../config/chromaConnections.js";

// Creates an Error with an HTTP status code for the controller to return
function createServiceError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Embeds chunks in small parallel batches to avoid hitting Gemini API rate limits.
 */
async function embedChunksInBatches(chunks, batchSize = 5) {
  const embeddings = [];
  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize);
    const batchEmbeddings = await Promise.all(
      batch.map((chunk) => createEmbedding(chunk))
    );
    embeddings.push(...batchEmbeddings);
  }
  return embeddings;
}

// Formats conversation metadata for the header conversation switcher
function serializeConversationSummary(conv) {
  return {
    id: conv._id.toString(),
    title: conv.title,
    updatedAt: conv.updatedAt,
    messageCount: conv.messages.length,
  };
}

// Formats a full conversation including all saved message turns
function serializeConversation(conv) {
  return {
    id: conv._id.toString(),
    title: conv.title,
    updatedAt: conv.updatedAt,
    messages: conv.messages.map((m) => ({
      id: m._id.toString(),
      role: m.role,
      content: m.content,
      sources: m.sources || [],
      attachments: m.attachments || [],
      createdAt: m.createdAt,
    })),
  };
}

/**
 * Searches the user's private ChromaDB collection for the top matching PDF chunks.
 * Falls back to knowledge.json cosine-similarity search if the user has no PDFs indexed yet.
 */
async function retrieveContextForUser(userId, queryEmbedding) {
  let topKData = [];
  let sources = [];

  // 1. Query user's own ChromaDB collection first
  try {
    const collection = await getUserCollection(userId);
    const count = await collection.count();

    if (count > 0) {
      const results = await collection.query({
        queryEmbeddings: [queryEmbedding],
        nResults: Math.min(4, count),
        include: ["documents", "metadatas", "distances"],
      });

      const docs = results.documents?.[0] || [];
      const metas = results.metadatas?.[0] || [];
      const distances = results.distances?.[0] || [];

      topKData = docs
        .map((text, idx) => ({
          text,
          source: metas[idx]?.source || "Uploaded PDF",
          distance: distances[idx],
        }))
        .filter((item) => Boolean(item.text));

      // Deduplicate source badges so the UI displays one badge per PDF filename
      const seenSources = new Map();
      for (const item of topKData) {
        if (!seenSources.has(item.source)) {
          const score =
            typeof item.distance === "number"
              ? Math.max(0, 1 - item.distance).toFixed(2)
              : undefined;
          seenSources.set(item.source, {
            title: item.source,
            ...(score ? { score } : {}),
          });
        }
      }
      sources = Array.from(seenSources.values());
    }
  } catch (chromaError) {
    console.warn(
      "ChromaDB query skipped, falling back to knowledge.json:",
      chromaError.message
    );
  }

  // 2. Fallback to knowledge.json when no PDF chunks exist for this user
  if (topKData.length === 0) {
    const knowledge = fetchData();
    const knowledgeEmbeddings = await Promise.all(
      knowledge.map((item) =>
        createEmbedding(`${item.question} ${item.answer}`)
      )
    );

    topKData = knowledgeEmbeddings
      .map((itemEmbedding, index) => ({
        ...knowledge[index],
        score: cosineSimilarity(queryEmbedding, itemEmbedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    sources = topKData.map((item) => ({
      title: item.category || "HR Policy",
      score: item.score.toFixed(2),
    }));
  }

  return { topKData, sources };
}

/**
 * Returns summaries of the 50 most recent conversations for a user.
 */
export async function getUserConversations(userId) {
  const conversations = await Conversation.find({ userId })
    .sort({ updatedAt: -1 })
    .limit(50);
  return conversations.map(serializeConversationSummary);
}

/**
 * Creates a new empty conversation owned by the given user.
 */
export async function createUserConversation(userId, title = "New conversation") {
  const conversation = await Conversation.create({
    userId,
    title: title.trim() || "New conversation",
    messages: [],
  });
  return serializeConversation(conversation);
}

/**
 * Loads one conversation and verifies it belongs to the requesting user.
 */
export async function getUserConversationById(userId, conversationId) {
  if (!mongoose.isValidObjectId(conversationId)) {
    throw createServiceError(400, "Invalid conversation ID");
  }

  const conversation = await Conversation.findOne({ _id: conversationId, userId });
  if (!conversation) {
    throw createServiceError(404, "Conversation not found");
  }

  return serializeConversation(conversation);
}

/**
 * Deletes a conversation owned by the requesting user.
 */
export async function deleteUserConversation(userId, conversationId) {
  if (!mongoose.isValidObjectId(conversationId)) {
    throw createServiceError(400, "Invalid conversation ID");
  }

  const deleted = await Conversation.findOneAndDelete({ _id: conversationId, userId });
  if (!deleted) {
    throw createServiceError(404, "Conversation not found");
  }
}

/**
 * Handles one chat turn: loads conversation memory, retrieves user-scoped RAG context,
 * generates a Gemini response, and saves both turns back into MongoDB.
 */
export async function processChatMessage({
  userId,
  message,
  conversationId,
  attachments = [],
}) {
  const cleanMessage = message.trim();

  // Load existing conversation or create a new one if none was supplied
  let conversation = null;
  if (conversationId) {
    if (!mongoose.isValidObjectId(conversationId)) {
      throw createServiceError(400, "Invalid conversationId");
    }
    conversation = await Conversation.findOne({ _id: conversationId, userId });
    if (!conversation) {
      throw createServiceError(404, "Conversation not found");
    }
  } else {
    conversation = await Conversation.create({
      userId,
      title:
        cleanMessage.length > 40
          ? `${cleanMessage.slice(0, 40)}...`
          : cleanMessage,
      messages: [],
    });
  }

  // Pass the last 10 turns of this conversation as memory for follow-up questions
  const history = conversation.messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  // Embed the query and fetch relevant context from this user's vector store
  const queryEmbedding = await createEmbedding(cleanMessage);
  const { topKData, sources } = await retrieveContextForUser(userId, queryEmbedding);

  // Build prompt with memory + retrieved context and generate Gemini reply
  const ragPrompt = promptRagPrepared(cleanMessage, topKData, history);
  const reply = await generateResponse(ragPrompt);

  const sanitizedAttachments = Array.isArray(attachments)
    ? attachments
        .filter((a) => a && a.name)
        .map((a) => ({ name: a.name, size: a.size, type: a.type }))
    : [];

  // Auto-title the conversation using the first user message
  if (
    conversation.messages.length === 0 &&
    conversation.title === "New conversation"
  ) {
    conversation.title =
      cleanMessage.length > 40
        ? `${cleanMessage.slice(0, 40)}...`
        : cleanMessage;
  }

  // Persist both user prompt and assistant reply in MongoDB
  conversation.messages.push(
    {
      role: "user",
      content: cleanMessage,
      attachments: sanitizedAttachments,
    },
    {
      role: "assistant",
      content: reply,
      sources,
    }
  );

  await conversation.save();

  return {
    reply,
    sources,
    conversation: serializeConversation(conversation),
  };
}

/**
 * Extracts text from an uploaded PDF, splits it into chunks, embeds them,
 * and stores them in the user's private ChromaDB collection.
 */
export async function processPdfUpload({ userId, file, conversationId }) {
  const text = await extractTextFromPdf(file.path);
  if (!text) {
    throw createServiceError(
      400,
      "No readable text found in this PDF (scanned/image PDFs are not supported)."
    );
  }

  const chunks = chunkText(text, 800, 150);
  const embeddings = await embedChunksInBatches(chunks);

  // Store chunks exclusively inside the signed-in user's ChromaDB collection
  const collection = await getUserCollection(userId);
  const ids = chunks.map((_, idx) => `${userId}-${file.filename}-chunk-${idx}`);
  const metadatas = chunks.map((_, idx) => ({
    userId,
    source: file.originalname,
    filename: file.filename,
    chunkIndex: idx,
  }));

  await collection.upsert({
    ids,
    embeddings,
    documents: chunks,
    metadatas,
  });

  // Optionally log the upload inside the active conversation history
  let updatedConversation = null;
  if (conversationId && mongoose.isValidObjectId(conversationId)) {
    const conversation = await Conversation.findOne({ _id: conversationId, userId });
    if (conversation) {
      conversation.messages.push(
        {
          role: "user",
          content: `Uploaded ${file.originalname}`,
          attachments: [
            {
              name: file.originalname,
              size: file.size,
              type: file.mimetype,
            },
          ],
        },
        {
          role: "assistant",
          content: `PDF uploaded and indexed in your private knowledge base: **${file.originalname}** (${chunks.length} chunks indexed). You can now ask questions about it!`,
          sources: [{ title: file.originalname }],
        }
      );
      await conversation.save();
      updatedConversation = serializeConversation(conversation);
    }
  }

  return {
    message: "PDF processed and stored in ChromaDB",
    chunksStored: chunks.length,
    conversation: updatedConversation,
    file: {
      filename: file.filename,
      originalName: file.originalname,
      path: file.path,
      size: file.size,
    },
  };
}
