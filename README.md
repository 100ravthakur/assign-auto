# DocChat — Chat With Your Documents

A full-stack RAG application where users sign up, upload PDF documents, and ask questions in plain language. Answers cite their sources so users can verify every claim.

**Live demo:** https://frontend-gamma-jade-94kqdzhabf.vercel.app

## Quick Start

### Prerequisites
- Node.js 20+
- Docker (for PostgreSQL + pgvector)
- Gemini API key (free — get one at https://aistudio.google.com/apikey)

### One-command start

```bash
# 1. Clone and enter the project
cd chat-with-docs

# 2. Set up API keys
cp .env.example .env
# Edit .env with your GEMINI_API_KEY (free from https://aistudio.google.com/apikey)

# 3. Start everything
./start.sh        # Linux/Mac
# or
./start.ps1       # Windows PowerShell
```

This starts PostgreSQL (via Docker), runs migrations, and launches both backend (port 3001) and frontend (port 3000).

### Manual start

```bash
# Terminal 1: Database
docker compose up db -d

# Terminal 2: Backend
cd backend
npm install
DATABASE_URL=postgresql://chatdocs:chatdocs_dev@localhost:5432/chatdocs npx tsx src/db/migrate.ts
DATABASE_URL=postgresql://chatdocs:chatdocs_dev@localhost:5432/chatdocs npm run dev

# Terminal 3: Frontend
cd frontend
npm install
npm run dev
```

Open http://localhost:3000

## How It Works

### Upload Flow
1. User uploads a PDF via the Documents page
2. Backend saves the file and creates a document record (status: `processing`)
3. Background job extracts text from the PDF using `pdf-parse`
4. Text is split into overlapping chunks (~800 chars with 200 char overlap)
5. Each chunk is embedded locally using `all-MiniLM-L6-v2` (no API key needed)
6. Chunks + embeddings are stored in PostgreSQL with pgvector
7. Document status changes to `ready`

### Chat Flow
1. User asks a question in the Chat page
2. Question is embedded locally using the same model
3. pgvector finds the top 6 most similar chunks (filtered by `user_id`)
4. Chunks are assembled into a context block with source metadata
5. Gemini generates an answer, citing sources inline as `[Source N]`
6. Answer + source metadata are saved and displayed with expandable citations

### Data Model
- **users** — email/password auth with bcrypt
- **documents** — uploaded PDFs with processing status
- **chunks** — text segments with page numbers and vector embeddings
- **conversations** — chat threads per user
- **messages** — user questions and assistant answers with source citations

## Decisions and Trade-offs

### What I chose

| Decision | Why |
|----------|-----|
| **pgvector over Pinecone/Qdrant** | Single database for everything. Simpler ops, one `docker compose up`. Good enough for the document volumes a single user handles. |
| **Local embeddings (all-MiniLM-L6-v2)** | Runs locally via `@xenova/transformers`. No API key needed, free, and fast. 384 dimensions is compact but effective for document retrieval. |
| **Gemini Flash for generation** | Free tier with generous limits. Good at following citation instructions. No credit card required. |
| **Sentence-boundary chunking with overlap** | Preserves semantic coherence better than fixed-character splits. Overlap prevents information loss at chunk boundaries. |
| **Background processing** | Users see immediate upload confirmation. Status polling shows when processing completes. |
| **JWT auth (not OAuth)** | Minimal complexity for a v1. No third-party dependencies. Easy to add OAuth later. |
| **Cascading deletes** | When a document is deleted, its chunks and embeddings are removed via FK cascades. File is deleted from disk. True deletion as users expect. |

### What I chose not to build

| Feature | Why not |
|---------|---------|
| **Streaming responses** | Adds complexity (SSE/WebSocket). Non-streaming is simpler and reliable for v1. Would be the first thing to add. |
| **OCR for scanned PDFs** | `pdf-parse` handles text-based PDFs. Scanned documents need Tesseract or a cloud OCR service — adds significant complexity and cost. |
| **Table-aware chunking** | Tables in PDFs are hard to extract structurally. The current approach treats table text as regular text, which works for simple tables but loses structure on complex ones. A production version would use something like `tabula-py` or an LLM-based table extractor. |
| **Document-scoped chat** | Currently searches across all user documents. Scoping to specific documents would be a quick filter addition. |
| **Rate limiting** | No abuse protection on API endpoints. Would add express-rate-limit for production. |
| **Email verification** | Signup works without email verification. Would add for production. |

## Biggest Risks

1. **PDF extraction quality** — `pdf-parse` struggles with complex layouts, scanned documents, and tables. Wrong extraction → wrong answers. This is the single biggest quality risk.

2. **Embedding model mismatch** — The embedding model may not capture domain-specific semantics well. A financial contract and a medical report need different understanding. Fine-tuned embeddings would help but are expensive.

3. **Context window limits** — With 6 chunks of ~800 chars each, we provide ~4800 chars of context. This may miss relevant information spread across a large document. Increasing top-K helps but adds noise and cost.

4. **Hallucination despite grounding** — Even with strict citation instructions, LLMs can still synthesize plausible-sounding answers that aren't in the sources. The citation UI helps users verify, but doesn't prevent the problem.

5. **Rate limits** — Gemini's free tier has rate limits (15 RPM). At high volume, would need a paid tier or a different provider. Caching common queries would help.

## Deployment

The app is deployed on three free-tier services:

| Service | Role | URL |
|---------|------|-----|
| **Vercel** | Next.js frontend | https://frontend-gamma-jade-94kqdzhabf.vercel.app |
| **Render** | Express backend (Docker) | https://assign-auto.onrender.com |
| **Neon** | PostgreSQL + pgvector | Managed (US East) |

The backend runs in a `node:20-slim` Docker container (not Alpine — Alpine's musl libc breaks ONNX Runtime, which `@xenova/transformers` requires). Render's free tier sleeps after 15 min of inactivity; first request after sleep takes ~30s while the container boots and the embedding model loads.

## AI Setup

See `CLAUDE.md` for the full AI development setup, including one place the AI was wrong and how it was caught.
