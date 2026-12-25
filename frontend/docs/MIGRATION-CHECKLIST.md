# Socratic AI — Safe Migration Checklist

## Stage 1 — Schema and backend starter
- [x] Preserve the application source.
- [x] Draft independent Supabase schema for profiles and learning sessions.
- [x] Add automatic profile creation for new Supabase Auth users.
- [x] Add RLS policies for per-user access.
- [x] Add authenticated Gemini Edge Function starter.

## Stage 2 — Frontend authentication source migration
- [x] Replace Lovable Auth provider with Supabase Auth provider.
- [x] Add email/password sign-up and sign-in.
- [x] Add password reset email and password update flow.
- [x] Restore Supabase sessions from persistent browser storage.
- [x] Add sign-out and update protected app screens.
- [x] Remove Lovable Auth SDK, preview storage, and Lovable Vite config dependency from the app manifest.
- [ ] Install dependencies and run TypeScript/build/lint/tests.
- [ ] Verify email confirmation and password recovery against a live Supabase project.

## Stage 3 — Independent project setup and AI backend
- [ ] Create the new Supabase project.
- [ ] Review and apply the SQL migration.
- [ ] Configure Email provider and allowed redirect URLs.
- [ ] Deploy the `socratic-tutor` Edge Function.
- [ ] Configure `GEMINI_API_KEY`, model, and allowed app origin as server secrets.
- [ ] Add request quotas/rate limiting and monitoring.
- [ ] Verify each user can only read/write their own records.

## Stage 4 — Verification and release
- [ ] Test sign-up, email confirmation, login, logout, and password reset/update.
- [ ] Test refresh/session restoration.
- [ ] Test session save/reopen/delete.
- [ ] Test cross-account data isolation with two test accounts.
- [ ] Test Edge Function auth, invalid input, provider errors, and quota behavior.
- [ ] Build and test the app on the target Android phone.
- [ ] Package as a native Android app only after the web app passes verification.

## Stop conditions
Stop and investigate if a test user can access another user's records, any secret enters the browser bundle, auth works only in a hosted preview, or a build/test fails after a change.
