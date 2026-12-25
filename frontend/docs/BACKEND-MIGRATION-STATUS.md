# Socratic AI — Backend Migration Status

## Included

- Supabase SQL migration for `profiles` and `learning_sessions`.
- RLS policies that scope each student's data to `auth.uid()`.
- Profile-creation trigger for new Supabase Auth users.
- Gemini Edge Function starter with server-side API-key handling and input validation.
- Frontend Supabase Auth provider for email/password sign-in, sign-up, password reset, password update, persistent session restoration, and sign-out.
- Lovable Auth SDK and preview-session bridge removed from the app's runtime source and package manifest.

## Not yet complete or deployed

- No new Supabase project has been created or connected.
- No live schema has been applied and no existing student accounts/data have been transferred.
- Dependencies could not be installed in this environment, so TypeScript, build, lint, and automated tests have not been run.
- Email confirmation and password-recovery redirect behavior must be verified against the destination project's Auth settings.
- The Gemini Edge Function is a starter and does not yet have durable request quotas/rate limiting.
- Native Android packaging and Play Store preparation have not started.

## Required next steps

1. Configure the destination Supabase project and environment variables.
2. Apply and verify the SQL migration on that new project.
3. Install dependencies and resolve any TypeScript/build errors.
4. Test sign-up, confirmation, sign-in, sign-out, password reset/update, reload/session restore, and two-account data isolation.
5. Deploy and test the AI Edge Function with server-side Gemini secrets.
