import { GoogleGenAI } from "@google/genai";

// Reuse the SDK client instance as long as the API key stays the same
let cachedClient = null;
let cachedApiKey = null;

/**
 * Returns a cached GoogleGenAI client initialized with the provided API key.
 */
function getAiClient(apiKey = process.env.GEMINI_API_KEY) {
  if (!apiKey) {
    throw new Error("API key is required for Gemini");
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }

  return cachedClient;
}

/**
 * Converts a text string into a numeric vector embedding using Gemini's embedding model.
 */
export async function createEmbedding(query, apiKey = process.env.GEMINI_API_KEY) {
  if (!query || typeof query !== "string" || !query.trim()) {
    throw new Error("Query must be a non-empty string");
  }

  try {
    const ai = getAiClient(apiKey);
    const embedding = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: query,
    });

    const values = embedding.embeddings?.[0]?.values;
    if (!values) {
      throw new Error("No embedding values returned from Gemini API");
    }

    return values;
  } catch (error) {
    console.error("Gemini embedding error:", error);
    throw error;
  }
}

/**
 * Sends a prompt (including RAG context and conversation memory) to Gemini Interactions API
 * and returns the generated text reply.
 */
export async function generateResponse(
  prompt,
  {
    apiKey = process.env.GEMINI_API_KEY,
    modelName = process.env.GEMINI_MODEL,
    systemInstruction = "You are a helpful assistant.",
  } = {}
) {
  if (!prompt || typeof prompt !== "string") {
    throw new Error("Prompt must be a non-empty string");
  }
  if (!modelName) {
    throw new Error("Model name is required for Gemini");
  }

  try {
    const ai = getAiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: modelName,
      system_instruction: systemInstruction,
      input: prompt,
      generation_config: {
        thinking_level: "low",
      },
    });

    return interaction.output_text ?? "";
  } catch (error) {
    console.error("Gemini generation error:", error);
    throw error;
  }
}
