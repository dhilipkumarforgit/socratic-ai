# Socratic AI v1.0 — ₹0 Free Public Launch Guide (Tanglish + English)

Intha guide follow pannina **₹0 cost (card illaama)** unga **Socratic AI** app-a public HTTPS link-la live panna mudiyum, ella students-um use panna mudiyum!

---

## Step 1: Supabase Database & Login Setup (Free — 2 mins)
1. [supabase.com](https://supabase.com) open panni free account create pannu → **New Project** (`socratic-ai`).
2. **SQL Editor**-la keelairukura **2 files**-a order-la copy-paste panni **Run** pannu:
   1. `frontend/supabase/migrations/202612220001_initial_schema.sql`
   2. `frontend/supabase/migrations/202612250002_learning_analytics.sql`
3. **Authentication → Providers → Email** enable irukka nu check pannu.
4. **Project Settings → API**-la irunthu intha **2 public values** copy panniko:
   - `Project URL` (`https://xxxxx.supabase.co`)
   - `Publishable / Anon Key` *(IMPORTANT: `service_role` key edukkaatha / share pannatha!)*

---

## Step 2: FastAPI Backend Deploy on Render (Free — 3 mins)
1. Intha folder-a unga private/public GitHub repo-la upload pannu *(note: `.env` file commit pannaatha!)*.
2. [render.com](https://render.com) → **New → Web Service** (or **Blueprint** using `render.yaml`) → select your GitHub repo.
   - Root Directory: `backend`
   - Runtime: `Docker`
   - Plan: `Free`
3. **Environment Variables** section-la direct-aa paste pannu *(safe — chat/code-la theriyaathu!)*:
   - `AI_PROVIDER` = `auto`
   - `GEMINI_API_KEY` = *(unga Google AI Studio key)*
   - `GEMINI_MODEL` = `gemini-3.1-flash-lite`
   - `GROQ_API_KEY` = *(optional — free backup key from [console.groq.com](https://console.groq.com))*
   - `SUPABASE_URL` = *(Step 1 URL)*
   - `SUPABASE_ANON_KEY` = *(Step 1 Publishable/Anon Key)*
   - `REQUIRE_SUPABASE_AUTH` = `true`
   - `RATE_LIMIT_PER_MINUTE` = `12`
   - `RATE_LIMIT_PER_DAY` = `120`
   - `CORS_ORIGINS` = `https://YOUR_VERCEL_APP.vercel.app` *(Step 3 mudinjathum update pannu!)*
4. Deploy mudinjathum unga public backend URL kidaikkum:
   - `https://socratic-ai-backend.onrender.com/health` open panni `active_provider: "gemini"` nu verify pannu!

---

## Step 3: Frontend Deploy on Vercel (Free — 2 mins)
1. [vercel.com](https://vercel.com) → **Add New → Project** → select the same GitHub repo.
   - Root Directory: `frontend`
   - Framework Preset: **Other** (TanStack Start SSR via Nitro — Vercel auto-detects or run `bun run build`)
   - Note: `frontend/` uses TanStack Start (`dist/client` + `dist/server`). Enable SPA mode in TanStack Start (`spa: { enabled: true }`) before wrapping into Capacitor APK so `dist/client/index.html` is generated.
2. **Environment Variables**:
   - `VITE_API_URL` = `https://socratic-ai-backend.onrender.com` *(Step 2 URL)*
   - `VITE_SUPABASE_URL` = *(Step 1 URL)*
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = *(Step 1 Publishable/Anon Key)*
3. Deploy! Unaku public HTTPS URL kidaikkum: `https://socratic-ai.vercel.app`
4. **Final tiny hookup:**
   - **Render** → `CORS_ORIGINS` la unga Vercel URL add pannu.
   - **Supabase → Authentication → URL Configuration → Redirect URLs** la `https://socratic-ai.vercel.app/login` add pannu.

---

## Step 4: Optional Android APK (Capacitor — Free!)
First enable SPA static shell in `frontend/vite.config.ts` (`tanstackStart({ spa: { enabled: true } })`) and run `bun run build` so `dist/client/index.html` is generated. Then:
```bash
cd frontend
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
npx cap add android
npx cap sync
npx cap open android
```
Android Studio-la **Build → Build APK(s)** click panna direct share panna APK ready!

---

## Local Computer Run (Quick Test)
**Terminal 1 (Backend):**
```bash
cd backend
cp .env.example .env    # add GEMINI_API_KEY inside .env
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000
```
**Terminal 2 (Frontend):**
```bash
cd frontend
cp .env.example .env
bun install             # or npm install
bun run dev
```

## Security Checklist
- Never commit `.env` files or API keys to GitHub.
- Never put `GEMINI_API_KEY`, `GROQ_API_KEY`, or Supabase `service_role` key inside `VITE_*` variables.
- Keep RLS enabled on all Supabase tables (`profiles`, `learning_sessions`, `concept_mastery`).
- Built-in rate limiting (`12/min`, `120/day`) protects your free AI quota from abuse.
