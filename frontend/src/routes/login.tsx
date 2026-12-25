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

function Login() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { user, loading, authMode, signIn, signUp, resetPassword, updatePassword } = useAuth();
  const [mode, setMode] = useState<"login" | "signup" | "reset" | "update">(search.reset ? "update" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(search.error ? "Sign-in did not complete. Please try again." : "");
  const [notice, setNotice] = useState(search.reset ? "Your password can now be updated after signing in." : "");

  useEffect(() => {
    if (user && mode !== "update") void navigate({ to: "/dashboard" });
  }, [user, mode, navigate]);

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
