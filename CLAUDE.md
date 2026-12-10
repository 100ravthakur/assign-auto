# CLAUDE.md — DocChat Project

## Project Overview
A RAG-based document chat application where users upload PDFs and ask questions in natural language. Built as a take-home for ViralLens.

## Stack
- **Frontend:** Next.js 14 (App Router) + Tailwind CSS + TypeScript
- **Backend:** Express + TypeScript
- **Database:** PostgreSQL 16 + pgvector extension
- **Embeddings:** OpenAI text-embedding-3-small (1536 dimensions)
- **LLM:** Claude claude-sonnet-4-20250514 via Anthropic SDK
- **Infrastructure:** Docker Compose

## Architecture
- `backend/` — Express API server (port 3001)
- `frontend/` — Next.js app (port 3000)
- `docker-compose.yml` — PostgreSQL with pgvector

## Key Conventions
- All API routes prefixed with `/api/`
- JWT auth with Bearer tokens
- All database queries filter by `user_id` for privacy isolation
- PDF processing happens asynchronously after upload
- Chunks stored with page numbers for citation tracking

## Commands
- `./start.sh` or `./start.ps1` — Start everything (DB, backend, frontend)
- `cd backend && npm run dev` — Backend only
- `cd frontend && npm run dev` — Frontend only
- `cd backend && npm run db:migrate` — Run migrations

## Where the AI was wrong
During development, Claude initially suggested using `pdf-parse` with per-page extraction by splitting on form-feed characters (`\f`). Testing revealed that many PDFs don't use form-feed as a page separator — the library concatenates all text into one string. I caught this by uploading a multi-page PDF and checking the chunk metadata: all chunks showed "Page 1". The fix was to treat the form-feed split as best-effort and fall back to treating the entire text as a single block when page splits aren't detected, preserving the page count from PDF metadata for display purposes.
