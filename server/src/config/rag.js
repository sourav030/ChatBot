import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { PDFParse } from "pdf-parse";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Reads and parses the fallback HR knowledge base from server/data/knowledge.json.
 */
export function fetchData() {
  const filePath = path.resolve(__dirname, "..", "..", "data", "knowledge.json");

  try {
    const data = fs.readFileSync(filePath, "utf8");
    const knowledge = JSON.parse(data);

    if (!Array.isArray(knowledge)) {
      throw new Error("knowledge.json must contain an array of entries");
    }

    return knowledge;
  } catch (error) {
    console.error("Failed to fetch knowledge data:", error);
    throw error;
  }
}

/**
 * Extracts plain text from a saved PDF file on disk using pdf-parse.
 */
export async function extractTextFromPdf(filePath) {
  const buffer = await fs.promises.readFile(filePath);
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    return (result?.text || "").replace(/\r\n/g, "\n").trim();
  } finally {
    // Release pdf.js worker resources after extraction
    await parser.destroy();
  }
}

/**
 * Splits long text into overlapping chunks so context is preserved across boundaries
 * and each chunk fits cleanly inside embedding token limits.
 */
export function chunkText(text, chunkSize = 800, overlap = 150) {
  const cleanText = (text || "").replace(/\s+/g, " ").trim();
  if (!cleanText) return [];

  const safeOverlap = Math.min(overlap, Math.floor(chunkSize / 2));
  const chunks = [];
  let start = 0;

  while (start < cleanText.length) {
    let end = Math.min(start + chunkSize, cleanText.length);

    // Prefer breaking on whitespace so words are not split mid-word
    if (end < cleanText.length) {
      const lastSpace = cleanText.lastIndexOf(" ", end);
      if (lastSpace > start + Math.floor(chunkSize * 0.5)) {
        end = lastSpace;
      }
    }

    const chunk = cleanText.slice(start, end).trim();
    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= cleanText.length) break;
    // Step back by overlap characters for the next chunk
    start = Math.max(end - safeOverlap, start + 1);
  }

  return chunks;
}

/**
 * Builds a prompt using all entries from knowledge.json.
 */
export function promptPrepared(query, history = []) {
  const knowledge = fetchData();
  return promptRagPrepared(query, knowledge, history);
}

/**
 * Builds the final grounded RAG prompt combining conversation memory,
 * top retrieved document chunks, and the current user question.
 */
export function promptRagPrepared(message, topKData = [], history = []) {
  // Format either ChromaDB PDF chunks ({ text, source }) or knowledge.json Q&A items
  const context = topKData
    .map((item, index) => {
      if (item.text) {
        const sourceLabel = item.source ? ` (Source: ${item.source})` : "";
        return `[Chunk ${index + 1}${sourceLabel}]\n${item.text}`;
      }

      return `Question: ${item.question}\nAnswer: ${item.answer}`;
    })
    .join("\n\n");

  // Format recent turns of the active conversation as short-term memory
  const formattedHistory =
    Array.isArray(history) && history.length > 0
      ? history
          .map((msg) => `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}`)
          .join("\n")
      : "No prior messages in this conversation.";

  return `
You are a helpful AI assistant.

Use the Conversation History as memory to understand follow-up questions and context from earlier turns.
Answer factual questions about documents or policies using only the provided Context.
If the requested document/policy information is not available in the Context (and not part of prior conversation memory), say that i don't know only.
Do not invent policies or facts.

Conversation History:
${formattedHistory}

Context:
${context || "No context available."}

User Question:
${message}
  `.trim();
}
