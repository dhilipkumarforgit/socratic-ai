# Backend migration changelog

## 2026-12-22 — independent backend foundation

- Added independent Supabase schema migration for student profiles and learning sessions.
- Added per-user RLS policies and supporting constraints/indexes.
- Added authenticated Gemini Edge Function starter with server-side API key handling and input validation.
- Removed the exported Lovable environment file and replaced it with a placeholder `.env.example`.
- Preserved the existing application source rather than performing an unverified, broad authentication rewrite.

Remaining: frontend Supabase Auth migration, removal of all Lovable-specific runtime integrations/dependencies, destination project setup, live data migration (if needed), and full build/integration tests.
