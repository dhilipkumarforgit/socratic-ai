# SOCRATIC AI — Project Master Build (v1.0)

> *"A normal AI gives you the answer. Socratic AI helps you discover the answer."*

## Architecture

```
[ React 19 + Vite + Tailwind v4 Frontend / Capacitor Android ]
                            │
                            ▼  (HTTPS / Vite proxy `/backend`)
[ Python + FastAPI Backend — Socratic AI Brain ]
  ├── Adaptive Prompt Engine (3 levels × 5 modes × 4 languages)
  ├── Progressive Hint System (Hint 1/3 → Hint 2/3 → Simple Explain)
  ├── Understanding Checker & Mastery Scoring (0–100%)
  ├── Weak Concept Tracker & Summary Generator
  └── Provider-Agnostic AI Layer
        ├── Gemini API (`GEMINI_API_KEY` — default)
        ├── OpenAI API (`OPENAI_API_KEY` — optional)
        └── Local Socratic Pedagogical Engine (offline/demo fallback)
                            │
                            ▼
[ Supabase Auth + PostgreSQL (RLS)  |  Local SQLite (scrypt demo mode) ]
```

## Quick Start

### 1. Start the FastAPI Backend
```bash
cd backend
cp .env.example .env          # Optional: add GEMINI_API_KEY / OPENAI_API_KEY / SUPABASE_*
.venv/bin/uvicorn app.main:app --reload --port 8000
```
- Interactive API Docs (great for college demos): `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

### 2. Start the Frontend
```bash
cd frontend
cp .env.example .env          # Optional: set VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY
bun install
bun run dev
```
Open `http://localhost:5173`. Vite proxies `/backend/*` → `http://127.0.0.1:8000`.

### 3. Switching from Local Student Mode → Cloud Supabase
1. Create a new Supabase project.
2. Apply migrations in order:
   - `frontend/supabase/migrations/202612220001_initial_schema.sql`
   - `frontend/supabase/migrations/202612250002_learning_analytics.sql`
3. Update `frontend/.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) and `backend/.env` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `REQUIRE_SUPABASE_AUTH=true`).
4. Add `GEMINI_API_KEY` (or `OPENAI_API_KEY`) to `backend/.env` to switch from the local pedagogical fallback to live LLM tutoring.

### 4. Android APK (Capacitor)
See `frontend/capacitor.config.ts`. After building the web app, add `@capacitor/core`, `@capacitor/cli`, and `@capacitor/android`, then run `npx cap add android && npx cap sync`.

## Tests & Verification
- Backend: `cd backend && .venv/bin/python -m pytest -v`
- Frontend: `cd frontend && bun run test && bunx tsc --noEmit && bun run build`
