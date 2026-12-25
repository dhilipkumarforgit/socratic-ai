import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Database, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { useAuth } from "@/integrations/auth/supabase-auth";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/login")({
  validateSearch: z.object({ error: z.string().optional(), error_description: z.string().optional(), reset: z.string().optional() }),
  head: () => pageHead("Login", "Log in or create your Socratic AI account."),
  component: Login,
});

function GoogleIcon() {
  return (
    <svg className="size-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg className="size-4.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

function Login() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { user, loading, authMode, signIn, signInWithOAuth, signUp, resetPassword, updatePassword } = useAuth();
  const [mode, setMode] = useState<"login" | "signup" | "reset" | "update">(search.reset ? "update" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<"google" | "github" | null>(null);
  const [error, setError] = useState(search.error ? "Sign-in did not complete. Please try again." : "");
  const [notice, setNotice] = useState(search.reset ? "Your password can now be updated after signing in." : "");

  useEffect(() => {
    if (user && mode !== "update") void navigate({ to: "/dashboard" });
  }, [user, mode, navigate]);

  async function handleOAuth(provider: "google" | "github") {
    setError("");
    setNotice("");
    setOauthBusy(provider);
    try {
      const result = await signInWithOAuth(provider);
      if (result.error) setError(result.error);
    } finally {
      setOauthBusy(null);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "reset") {
        const result = await resetPassword(email);
        if (result.error) setError(result.error);
        else setNotice("If an account exists for that email, a password reset link has been sent.");
      } else if (mode === "update") {
        const result = await updatePassword(password);
        if (result.error) setError(result.error);
        else {
          setNotice("Your password has been updated.");
          void navigate({ to: "/dashboard" });
        }
      } else if (mode === "signup") {
        if (password.length < 8) {
          setError("Use a password with at least 8 characters.");
          return;
        }
        const result = await signUp(email, password, displayName);
        if (result.error) setError(result.error);
        else if (result.needsEmailConfirmation) setNotice("Account created. Check your email to confirm your account, then log in.");
        else void navigate({ to: "/dashboard" });
      } else {
        const result = await signIn(email, password);
        if (result.error) setError(result.error);
        else void navigate({ to: "/dashboard" });
      }
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "signup"
      ? "Create your student account"
      : mode === "reset"
        ? "Reset your password"
        : mode === "update"
          ? "Choose a new password"
          : "Welcome back";

  return (
    <AppShell back title="Student Account" requireLogin={false}>
      <div className="space-y-5">
        <div className="flex flex-col items-center py-3 text-center">
          <Assistant size={60} />
          <h2 className="mt-4 text-xl font-bold">{title}</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Your learning history, mastery scores and chats stay private to your account.</p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-cyan">
            <Database className="size-3" />
            {authMode === "supabase" ? "Cloud Supabase Auth Active" : "Local Student Mode · Persistent SQLite"}
          </span>
        </div>

        {(mode === "login" || mode === "signup") && (
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => { setMode("login"); setError(""); setNotice(""); }}
              className={`rounded-xl py-2 text-sm font-semibold transition ${mode === "login" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => { setMode("signup"); setError(""); setNotice(""); }}
              className={`rounded-xl py-2 text-sm font-semibold transition ${mode === "signup" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              Create account
            </button>
          </div>
        )}

        {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-sky/40 bg-sky/10 px-4 py-3 text-sm">{notice}</p>}

        {(mode === "login" || mode === "signup") && authMode === "supabase" && (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy || loading || oauthBusy !== null}
              onClick={() => void handleOAuth("google")}
              className="tech-card flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-foreground transition hover:border-sky/60 active:scale-[0.99] disabled:opacity-60"
            >
              <GoogleIcon />
              {oauthBusy === "google" ? "Opening Google…" : "Continue with Google"}
            </button>
            <button
              type="button"
              disabled={busy || loading || oauthBusy !== null}
              onClick={() => void handleOAuth("github")}
              className="tech-card flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-foreground transition hover:border-sky/60 active:scale-[0.99] disabled:opacity-60"
            >
              <GitHubIcon />
              {oauthBusy === "github" ? "Opening GitHub…" : "Continue with GitHub"}
            </button>
            <div className="flex items-center gap-3 py-1 text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or use email
              <span className="h-px flex-1 bg-border" />
            </div>
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Student name</span>
              <input
                required
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-input bg-card px-4 py-3 outline-none focus:border-sky"
                placeholder="e.g. Karthik"
              />
            </label>
          )}
          {mode !== "update" && (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Email</span>
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-input bg-card px-4 py-3 outline-none focus:border-sky"
                placeholder="student@college.edu"
              />
            </label>
          )}
          {mode !== "reset" && (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Password</span>
              <input
                required
                type="password"
                minLength={8}
                autoComplete={mode === "signup" || mode === "update" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-input bg-card px-4 py-3 outline-none focus:border-sky"
                placeholder="At least 8 characters"
              />
            </label>
          )}
          <button type="submit" disabled={busy || loading} className="glow w-full rounded-2xl bg-primary py-3.5 font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-60">
            {busy ? "Please wait…" : mode === "signup" ? "Create Student Account" : mode === "reset" ? "Send reset link" : mode === "update" ? "Update password" : "Login"}
          </button>
        </form>

        <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm">
          {mode === "login" && authMode === "supabase" && (
            <button onClick={() => { setMode("reset"); setError(""); setNotice(""); }} className="text-muted-foreground hover:text-cyan">
              Forgot password?
            </button>
          )}
          {mode !== "login" && mode !== "update" && (
            <button onClick={() => { setMode("login"); setError(""); setNotice(""); }} className="font-semibold text-cyan">
              Back to login
            </button>
          )}
        </div>

        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border border-border bg-card/60 p-3.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-4.5 text-cyan" />
          <p>
            {authMode === "supabase"
              ? "Passwords are protected by Supabase Authentication with row-level security. Socratic AI never stores plaintext passwords."
              : "Running in Local Student Mode (persistent SQLite on FastAPI with scrypt-hashed passwords). Add your Supabase URL & key in .env to switch directly to cloud Supabase Auth."}
          </p>
        </div>
      </div>
    </AppShell>
  );
}
