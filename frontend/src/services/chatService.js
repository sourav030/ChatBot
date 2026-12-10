/**
 * API service for authentication, conversations, PDF indexing, and RAG chat.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const AUTH_STORAGE_KEY = 'rag-chat-auth';

export const SUGGESTED_PROMPTS = [
  {
    title: 'Summarize a document',
    description: 'Extract key takeaways and action items from uploaded context.',
    prompt: 'Summarize the key points from my uploaded documents and highlight any action items.',
  },
  {
    title: 'Explain RAG architecture',
    description: 'Walk through chunking, embeddings, vector search, and generation.',
    prompt: 'How does a modern Retrieval-Augmented Generation (RAG) pipeline work?',
  },
  {
    title: 'Key policies',
    description: 'Ask about company leave, attendance, or remote work policies.',
    prompt: 'What are the leave and work-from-home policies?',
  },
  {
    title: 'Follow-up memory',
    description: 'Test multi-turn memory with follow-up questions.',
    prompt: 'Give me a short 3-point overview of what is in my knowledge base.',
  },
];

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredAuth() {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function apiRequest(path, options = {}) {
  const auth = getStoredAuth();
  const headers = new Headers(options.headers || {});

  if (auth?.token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${auth.token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function signupUser({ name, email, password }) {
  return apiRequest('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
}

export async function loginUser({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchCurrentUser() {
  return apiRequest('/api/auth/me');
}

export async function listConversations() {
  return apiRequest('/api/conversations');
}

export async function createConversation(title = 'New conversation') {
  return apiRequest('/api/conversations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
}

export async function getConversation(conversationId) {
  return apiRequest(`/api/conversations/${conversationId}`);
}

export async function deleteConversation(conversationId) {
  return apiRequest(`/api/conversations/${conversationId}`, {
    method: 'DELETE',
  });
}

/**
 * Uploads a PDF file to POST /api/uploadpdf using multipart/form-data (`pdf` field).
 */
export async function uploadPdfFile(file, { conversationId, signal } = {}) {
  const formData = new FormData();
  formData.append('pdf', file);
  if (conversationId) {
    formData.append('conversationId', conversationId);
  }

  return apiRequest('/api/uploadpdf', {
    method: 'POST',
    body: formData,
    signal,
  });
}

/**
 * Sends the user prompt + conversationId to POST /api/chat and returns the assistant reply.
 */
export async function streamBotReply({
  prompt,
  conversationId,
  attachments = [],
  onToken,
  signal,
}) {
  const sanitizedAttachments = (attachments || []).map((f) => ({
    name: f.name,
    size: f.size,
    type: f.type,
  }));

  const data = await apiRequest('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: prompt,
      conversationId,
      attachments: sanitizedAttachments,
    }),
    signal,
  });

  const replyText = data.reply ?? '';
  onToken?.(replyText);

  return {
    content: replyText,
    sources: Array.isArray(data.sources) ? data.sources : [],
    conversation: data.conversation || null,
  };
}
