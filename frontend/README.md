# Socratic AI — Independent Backend Migration

This package contains the existing Socratic AI student app, an independent Supabase schema, and the first frontend migration from Lovable Auth to Supabase Auth.

## Stage 2 changes in this package

- Replaced the Lovable Auth session provider with a Supabase Auth provider.
- Added email/password sign-in, student account creation, password reset email, password update, and sign-out.
- Enabled Supabase session persistence and token refresh in the Supabase client.
- Updated the splash screen, login route, dashboard, and protected app shell to use Supabase Auth.
- Removed the Lovable Auth SDK and Lovable Vite configuration dependency from `package.json` and the Bun workspace lock metadata.
- Replaced the Lovable Vite config with the standard Vite + TanStack Start + React + Tailwind plugin setup.
- Removed Lovable preview-auth storage and obsolete Lovable auth integration files.

## Important: not yet a verified standalone release

This is a source migration, not a deployed application. No independent Supabase project has been created or configured, no existing user accounts have been transferred, and no live database has been changed. The app cannot sign users in until the environment values below are configured and the SQL migration is applied to the destination project.

A full TypeScript/build/test run was not possible in this environment because dependencies could not be installed. Treat this as a careful Stage 2 work-in-progress package, not a production release or ready-to-install APK.

## Setup for a new Supabase project

1. Create a new Supabase project.
2. Copy `.env.example` to `.env` and set the project URL and publishable (or anon) key. Do not put a service-role or secret key in a `VITE_` variable.
3. Review and apply `supabase/migrations/202612220001_initial_schema.sql` to the new project.
4. In Supabase Auth, enable Email provider. Configure the app's `/login` URL as an allowed redirect URL. Decide whether email confirmation is enabled; if enabled, students must confirm their email before the first sign-in.
5. Deploy the app with the same public Supabase URL and key available to the client and server runtime.
6. Configure Edge Function secrets (`GEMINI_API_KEY`, `GEMINI_MODEL`, and `APP_ORIGIN`) separately, then deploy `supabase/functions/socratic-tutor`.
7. Run the verification checklist in `docs/MIGRATION-CHECKLIST.md` before using real student accounts.

## Security notes

- Never commit `.env`, Gemini API keys, Supabase service-role keys, or Supabase secret keys.
- RLS is enabled on student tables; keep it enabled and do not add anonymous access to private student data.
- Passwords are handled by Supabase Auth; the application does not store raw passwords.
- Before public launch, add durable per-user quotas/rate limiting and monitoring to the AI function.
