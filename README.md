# DocChat — Chat With Your Documents

A full-stack RAG application where users sign up, upload PDF documents, and ask questions in plain language. Answers cite their sources so users can verify every claim.

## Quick Start

### Prerequisites
- Node.js 20+
- Docker (for PostgreSQL + pgvector)
- OpenAI API key (for embeddings)
- Anthropic API key (for answer generation)

### One-command start

```bash
# 1. Clone and enter the project
cd chat-with-docs

# 2. Set up API keys
cp .env.example .env
# Edit .env with your OPENAI_API_KEY and ANTHROPIC_API_KEY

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
5. Each chunk is embedded using OpenAI `text-embedding-3-small`
6. Chunks + embeddings are stored in PostgreSQL with pgvector
7. Document status changes to `ready`

### Chat Flow
1. User asks a question in the Chat page
2. Question is embedded using the same model
3. pgvector finds the top 6 most similar chunks (filtered by `user_id`)
4. Chunks are assembled into a context block with source metadata
5. Claude generates an answer, citing sources inline as `[Source N]`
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
| **text-embedding-3-small** | 3x cheaper than ada-002, comparable quality. 1536 dimensions is a good balance of accuracy and speed. |
| **Claude for generation** | Best at following citation instructions and not hallucinating beyond the provided context. |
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

5. **Cost at scale** — Every question requires an embedding call + an LLM call. At high volume, this gets expensive. Caching common queries would help.

## AI Setup

See `CLAUDE.md` for the full AI development setup, including one place the AI was wrong and how it was caught.
