import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  ChevronRight,
  Cpu,
  Download,
  Globe,
  History,
  Infinity as InfinityIcon,
  Info,
  LogOut,
  Moon,
  RotateCcw,
  Trash2,
  TrendingUp,
  UserCog,
  Volume2,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/integrations/auth/supabase-auth";
import { fetchHealth, providerLabel, type BackendHealth } from "@/lib/api";
import { LANGS } from "@/lib/i18n";
import { LEVELS } from "@/lib/options";
import { usePwaInstall } from "@/lib/pwa";
import { pageHead } from "@/lib/seo";
import { clearHistory, refreshCredits, resetAll, setState, signedOut, useAppState } from "@/lib/store";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Socratic AI settings and account."),
  component: SettingsPage,
});

const row = "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 text-left text-sm";
const group = "divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card";

function SettingsPage() {
  const s = useAppState();
  const router = useRouter();
  const { user, authMode, signOut, resetPassword } = useAuth();
  const { canInstall, installed, install } = usePwaInstall();
  const [error, setError] = useState("");
  const [health, setHealth] = useState<BackendHealth | null>(null);

  useEffect(() => {
    void fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
    void refreshCredits();
  }, []);

  const displayName = user?.user_metadata?.display_name || user?.displayName;
  const name = (typeof displayName === "string" ? displayName : user?.email) ?? "Student";
  const failed = () => toast.error("That didn't work. Please try again.");

  return (
    <AppShell back showNav title="Settings & Profile">
      <div className="holo-card holo-sheen mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 rounded-2xl p-4">
        <span className="neon-avatar-ring grid size-13 place-items-center rounded-full">
          <span className="grid size-full place-items-center rounded-full bg-[#06122c] text-lg font-bold text-cyan">
            {name.charAt(0).toUpperCase()}
          </span>
        </span>
        <span className="min-w-0">
          <span className="block truncate font-bold">{name}</span>
          {user?.email && user.email !== name && <span className="block truncate text-xs text-muted-foreground">{user.email}</span>}
          <span className="mt-0.5 block text-xs text-cyan">
            {s.sessions.length} sessions · {s.avgUnderstanding ? `${s.avgUnderstanding}% avg mastery` : "Start learning"}
          </span>
        </span>
      </div>

      {/* Free Chat & Analysis Credits Card */}
      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <div className="holo-card flex items-center gap-2.5 rounded-2xl p-3 text-xs">
          <InfinityIcon className="size-4.5 shrink-0 text-sky" />
          <div>
            <p className="font-semibold">Text Chats</p>
            <p className="text-[11px] text-sky/75">Always Free</p>
          </div>
        </div>
        <div className="holo-card flex items-center gap-2.5 rounded-2xl p-3 text-xs">
          <Zap className="size-4.5 shrink-0 text-cyan" />
          <div>
            <p className="font-semibold text-cyan">
              {s.analysisCreditsRemaining ?? s.analysisCreditsLimit}/{s.analysisCreditsLimit}
            </p>
            <p className="text-[11px] text-sky/75">Analysis Today</p>
          </div>
        </div>
      </div>

      {/* Live Backend & AI Status Card */}
      <div className="holo-card mb-4 flex items-center gap-3 rounded-2xl p-3.5 text-xs">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-sky/30 bg-sky/10 text-cyan">
          <Cpu className="size-4.5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-foreground">
            {health ? `Socratic v${health.version} · ${providerLabel(health.active_provider)}` : "Backend Offline"}
          </p>
          <p className="text-muted-foreground">
            Auth: {authMode === "supabase" ? "Supabase Auth (RLS)" : "Local Student Mode"}
            {health ? ` · Gemini ${health.gemini_configured ? "✓" : "–"} · Groq ${health.groq_configured ? "✓" : "–"}` : ""}
          </p>
        </div>
      </div>

      {canInstall && !installed && (
        <button
          onClick={() => void install()}
          className="glow mb-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
        >
          <Download className="size-4" />
          Install Socratic AI Mobile App
        </button>
      )}

      {error && <p role="alert" className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}

      <div className={group}>
        <Link to="/language" className={row}>
          <Globe className="size-4.5 text-cyan" />
          <span>Language (7 available)</span>
          <span className="flex items-center text-xs text-muted-foreground">
            {LANGS.find((l) => l.id === s.lang)?.label}
            <ChevronRight className="size-4" />
          </span>
        </Link>
        <Link to="/level" className={row}>
          <TrendingUp className="size-4.5 text-cyan" />
          <span>Learning level</span>
          <span className="flex items-center text-xs text-muted-foreground">
            {LEVELS.find((l) => l.id === s.level)?.label}
            <ChevronRight className="size-4" />
          </span>
        </Link>
        <button className={row} onClick={() => setState({ autoRead: !s.autoRead })} role="switch" aria-checked={s.autoRead}>
          <Volume2 className="size-4.5 text-cyan" />
          <span>Auto Read Aloud</span>
          <span className={`relative h-6 w-11 rounded-full transition ${s.autoRead ? "bg-primary" : "bg-muted"}`}>
            <span className={`absolute top-0.5 size-5 rounded-full bg-foreground shadow transition-all ${s.autoRead ? "left-5.5" : "left-0.5"}`} />
          </span>
        </button>
        <button className={row} onClick={() => setState({ theme: s.theme === "dark" ? "light" : "dark" })} role="switch" aria-checked={s.theme === "dark"}>
          <Moon className="size-4.5 text-cyan" />
          <span>Dark theme</span>
          <span className={`relative h-6 w-11 rounded-full transition ${s.theme === "dark" ? "bg-primary" : "bg-muted"}`}>
            <span className={`absolute top-0.5 size-5 rounded-full bg-foreground shadow transition-all ${s.theme === "dark" ? "left-5.5" : "left-0.5"}`} />
          </span>
        </button>
        <Link to="/history" className={row}>
          <History className="size-4.5 text-cyan" />
          <span>Learning history</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
      </div>

      <div className={`mt-4 ${group}`}>
        {authMode === "supabase" && (
          <button
            className={row}
            onClick={() => {
              if (!user?.email) return setError("No email address is available for this account.");
              void resetPassword(user.email).then(({ error: e }) =>
                e ? setError(e) : toast.success("If your account is eligible, a password reset email has been sent."),
              );
            }}
          >
            <UserCog className="size-4.5 text-cyan" />
            <span>Reset password</span>
            <ChevronRight className="size-4" />
          </button>
        )}
        <button
          className={row}
          onClick={() => {
            void signOut().then(({ error: e }) => {
              if (e) return setError(e);
              signedOut();
              void router.navigate({ to: "/" });
            });
          }}
        >
          <LogOut className="size-4.5 text-muted-foreground" />
          <span>Log out</span>
          <span />
        </button>
      </div>

      <div className={`mt-4 ${group}`}>
        <button
          className={row}
          onClick={() => {
            if (confirm("Delete all your saved conversations? This cannot be undone.")) {
              void clearHistory().then((ok) => (ok ? toast.success("Learning history cleared") : failed()));
            }
          }}
        >
          <Trash2 className="size-4.5 text-destructive" />
          <span>Clear conversation history</span>
          <span />
        </button>
        <button
          className={row}
          onClick={() => {
            if (confirm("Delete your saved conversations and reset your settings? This cannot be undone.")) {
              void resetAll().then((ok) => (ok ? toast.success("Your data was reset") : failed()));
            }
          }}
        >
          <RotateCcw className="size-4.5 text-destructive" />
          <span>Reset my data</span>
          <span />
        </button>
      </div>

      <div className={`mt-4 ${group}`}>
        <Link to="/about" className={row}>
          <Info className="size-4.5 text-cyan" />
          <span>About &amp; Architecture</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Socratic AI v2.3 · Free chats, daily Analysis credits &amp; private student data.
      </p>
    </AppShell>
  );
}
