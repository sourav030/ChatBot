# RAG AI Chat

A full-stack **Retrieval-Augmented Generation (RAG)** AI chatbot built with **React**, **Express**, **MongoDB**, **ChromaDB**, and the **Google Gemini SDK (`@google/genai`)**.

Each user has their own authenticated workspace with isolated PDF knowledge bases in ChromaDB, persistent multi-conversation storage in MongoDB, and short-term conversation memory sent to Gemini on every turn.

---

## Features

- **User Authentication:** Sign up and log in with hashed passwords (`bcryptjs`) and 7-day JWT tokens (`jsonwebtoken`).
- **Private Per-User Knowledge Base:** Uploaded PDFs are extracted (`pdf-parse`), split into overlapping chunks (`800` chars with `150`-char overlap), embedded with `gemini-embedding-001`, and stored in a user-scoped ChromaDB collection (`rag_user_<userId>`).
- **Grounded RAG Retrieval:** Every chat message embeds the user query, retrieves the top matching chunks from that user's ChromaDB collection (or falls back to `server/data/knowledge.json`), and returns grounded answers with source citations.
- **Conversation Memory & Persistence:** Conversations and messages are stored in MongoDB (`Conversation` model). The last 10 turns of the active conversation are passed as `Conversation History` memory to Gemini (`gemini-3.5-flash-lite` via `ai.interactions.create`).
- **Dark Navy & Teal Chat UI:** Centered dark-mode React interface with Sign In / Sign Up card, conversation switcher, PDF attachment upload, markdown/code formatting, and source badges.

---

## Project Structure

```text
RAG/
├── frontend/                   # React + Vite + Tailwind CSS v4
│   ├── src/
│   │   ├── component/          # AuthCard, ChatComposer, ChatMessage, EmptyState, Icons, MessageContent
│   │   ├── services/           # chatService.js (auth, conversations, PDF upload, chat API)
│   │   └── App.jsx
│   └── vite.config.js          # Proxies /api -> http://localhost:4000
│
└── server/                     # Node.js + Express backend (MVC + Service layer)
    ├── data/
    │   └── knowledge.json      # Fallback HR Q&A knowledge base
    ├── docs/                   # Uploaded PDFs (git-ignored)
    ├── src/
    │   ├── config/             # mongoConnection, chromaConnections, geminiProvider, multer, rag
    │   ├── controller/         # authController, chatController (req/res handlers)
    │   ├── middleware/         # auth.js (JWT), upload.js (Multer PDF validation)
    │   ├── model/              # User.js, Conversation.js (Mongoose schemas)
    │   ├── route/              # authRouter.js, chatRouter.js
    │   └── service/            # authService.js, chatService.js (business & RAG logic)
    ├── .env.example
    └── server.js
```

---

## How It Works

### 1. Authentication Flow (`/api/auth/*`)
1. Users register (`POST /api/auth/signup`) or sign in (`POST /api/auth/login`).
2. `authService` validates credentials against MongoDB (`User`) and returns a signed JWT.
3. The frontend saves the token in `localStorage` and sends `Authorization: Bearer <token>` on all protected requests.

### 2. PDF Upload & Indexing Flow (`POST /api/uploadpdf`)
1. A user attaches a `.pdf` in the chat composer and clicks **Send**.
2. `uploadPdfMiddleware` (`multer`) validates `application/pdf` and saves the file to `server/docs/`.
3. `extractTextFromPdf` (`pdf-parse`) reads the text, and `chunkText` splits it into `800`-character chunks with `150` characters of overlap snapped to word boundaries.
4. `createEmbedding` (`gemini-embedding-001`) embeds the chunks in batches of 5.
5. `getUserCollection(userId)` upserts the chunks, embeddings, and metadata (`userId`, `source`, `filename`, `chunkIndex`) into the user's private ChromaDB collection (`rag_user_<userId>`).

### 3. RAG Chat & Memory Flow (`POST /api/chat`)
1. `processChatMessage` loads the active MongoDB `Conversation` (or creates a new one) and takes the last 10 turns as conversation memory.
2. The user's message is embedded via `createEmbedding`.
3. `retrieveContextForUser` queries `rag_user_<userId>` in ChromaDB for the top 4 matching chunks (falling back to cosine similarity over `server/data/knowledge.json` if no PDFs are indexed yet).
4. `promptRagPrepared` combines **Conversation History** + **Retrieved Context** + **User Question** into a grounded prompt.
5. `generateResponse` calls Gemini's Interactions API and saves both the user prompt and assistant reply (with `sources`) back to MongoDB.

---

## API Endpoints

### Auth (`/api/auth`)
- `POST /api/auth/signup` — Create account (`{ name, email, password }`)
- `POST /api/auth/login` — Sign in (`{ email, password }`)
- `GET /api/auth/me` — Get current signed-in user *(protected)*

### Chat & Documents (`/api`) *(all protected)*
- `GET /api/conversations` — List user's conversations
- `POST /api/conversations` — Create a new conversation
- `GET /api/conversations/:id` — Get full message history for a conversation
- `DELETE /api/conversations/:id` — Delete a conversation
- `POST /api/chat` — Send message (`{ message, conversationId, attachments }`)
- `POST /api/uploadpdf` — Upload & index a PDF (`multipart/form-data`, field `pdf`)

---

## Local Setup

### Prerequisites
- **Node.js** v22+
- **MongoDB** running locally (or MongoDB Atlas URI)
- **ChromaDB** server running on port `8000`
- **Google Gemini API key**

### 1. Configure Environment Variables
Copy `server/.env.example` to `server/.env` and fill in your values:
```powershell
Copy-Item server\.env.example server\.env
```

### 2. Install Dependencies
```powershell
cd server
npm install

cd ..\frontend
npm install
```

### 3. Run the Services
Start ChromaDB (in terminal 1):
```powershell
chroma run --path ./chroma-data --host localhost --port 8000
```

Start the Express backend (in terminal 2):
```powershell
cd server
npm run dev
```

Start the React frontend (in terminal 3):
```powershell
cd frontend
npm run dev
```

Open the Vite URL shown in the terminal (e.g., `http://localhost:5173`), create an account, upload a PDF, and start chatting.
