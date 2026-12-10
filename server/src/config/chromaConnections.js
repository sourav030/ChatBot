import { ChromaClient } from "chromadb";

// Shared ChromaDB HTTP client configured from .env (defaults to localhost:8000)
const client = new ChromaClient({
    host: process.env.CHROMA_HOST || "localhost",
    port: Number(process.env.CHROMA_PORT) || 8000,
    ssl: false,
});

/**
 * Verifies that the ChromaDB server is reachable on startup.
 */
const connectChromadb = async () => {
    try {
        await client.heartbeat();
        console.log('Db connect successfully');
    } catch (error) {
        console.log('chroma connect error', error);
    }
};

/**
 * Returns or creates a ChromaDB collection without a built-in embedder,
 * because we supply pre-computed Gemini embedding vectors directly.
 */
export const getCollection = async (
    collectionName = process.env.CHROMA_COLLECTION || "hr_knowledge"
) => {
    return client.getOrCreateCollection({
        name: collectionName,
        embeddingFunction: null,
    });
};

/**
 * Returns a private, isolated ChromaDB collection scoped to a single user.
 * Ensures each user's uploaded PDF chunks never mix with other users' data.
 */
export const getUserCollection = async (userId) => {
    if (!userId) {
        throw new Error("userId is required to access user ChromaDB collection");
    }
    // Sanitize userId to satisfy ChromaDB collection naming rules
    const safeId = String(userId).replace(/[^a-zA-Z0-9_-]/g, "_");
    return getCollection(`rag_user_${safeId}`);
};

export { client };
export default connectChromadb;
