import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  BookOpen,
  BookOpenText,
  Camera,
  ChevronRight,
  Cpu,
  Download,
  Globe,
  GraduationCap,
  History,
  Infinity as InfinityIcon,
  Lightbulb,
  Mic,
  RotateCcw,
  Settings,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { SessionRow } from "@/components/SessionRow";
import { useAuth } from "@/integrations/auth/supabase-auth";
import { fetchHealth, providerLabel, type BackendHealth } from "@/lib/api";
import { LANGS } from "@/lib/i18n";
import { LEVELS } from "@/lib/options";
import { usePwaInstall } from "@/lib/pwa";
import { pageHead } from "@/lib/seo";
import { refreshCredits, useAppState } from "@/lib/store";

export const Route = createFileRoute("/dashboard")({
  head: () => pageHead("Dashboard", "Your Socratic AI learning command center."),
  component: Dashboard,
});

function Dashboard() {
  const s = useAppState();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { canInstall, installed, install } = usePwaInstall();
  const [health, setHealth] = useState<BackendHealth | null>(null);

  useEffect(() => {
    void fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
    void refreshCredits();
  }, []);

  const displayName = user?.user_metadata?.display_name || user?.displayName;
  const first = (typeof displayName === "string" ? displayName : user?.email)?.trim().split(/\s+/)[0] || "Student";
  const lang = LANGS.find((l) => l.id === s.lang)?.label ?? "English";
  const level = LEVELS.find((l) => l.id === s.level)?.label ?? "Beginner";
  const done = s.sessions.filter((x) => x.completed).length;

  const chip = "hud-pill flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-sky/60";
  const iconBtn = "tech-card grid size-10 place-items-center rounded-full transition hover:border-sky/60";

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan">Socratic Neural Core · v2.0</p>
          <h1 className="truncate text-2xl font-bold tracking-tight">Hello, {first}!</h1>
        </div>
        <div className="flex gap-1.5">
          <Link to="/settings" aria-label="Settings" className={iconBtn}>
            <Settings className="size-4.5 text-cyan" />
          </Link>
        </div>
      </div>

      {/* Futuristic Telemetry Strip: Free Chat + Daily Analysis Credits + AI Engine */}
      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <div className="tech-card flex items-center gap-2 rounded-2xl px-3 py-2">
          <InfinityIcon className="size-4 shrink-0 text-sky" />
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Chats</p>
            <p className="truncate text-xs font-bold text-foreground">Unlimited Free</p>
          </div>
        </div>
        <div className="tech-card flex items-center gap-2 rounded-2xl px-3 py-2">
          <Zap className="size-4 shrink-0 text-cyan" />
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Analysis Today</p>
            <p className="truncate text-xs font-bold text-cyan">
              {s.analysisCreditsRemaining ?? s.analysisCreditsLimit}/{s.analysisCreditsLimit} credits
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Link to="/language" className={chip}>
          <Globe className="size-3.5 text-cyan" />
          {lang}
        </Link>
        <Link to="/level" className={chip}>
          <TrendingUp className="size-3.5 text-cyan" />
          {level}
        </Link>
        <span className="hud-pill flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-sky">
          <Cpu className="size-3.5" />
          {health ? providerLabel(health.active_provider) : "Offline"}
        </span>
      </div>

      {/* Install Mobile App Banner */}
      {canInstall && !installed && (
        <button
          onClick={() => void install()}
          className="tech-card mt-3.5 flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition hover:border-sky/60"
        >
          <span className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/20 text-cyan">
              <Download className="size-4.5" />
            </span>
            <span>
              <span className="block text-xs font-bold">Install Socratic AI App</span>
              <span className="block text-[11px] text-muted-foreground">Full-screen mobile experience on your phone</span>
            </span>
          </span>
          <span className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">Install</span>
        </button>
      )}

      {/* Futuristic Socra AI Core Hero */}
      <div className="glow mt-4 overflow-hidden rounded-3xl border border-sky/30 bg-navy p-5 text-navy-foreground">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Assistant size={46} />
            <div>
              <p className="font-semibold tracking-tight">Socra AI Tutor</p>
              <p className="text-xs text-navy-foreground/75">
                <span className="mr-1.5 inline-block size-2 rounded-full bg-sky" />
                7 languages · Text, Image &amp; Voice
              </p>
            </div>
          </div>
        </div>
        <p className="mt-4 text-lg font-bold">Ask, Snap, or Speak Your Doubt</p>
        <p className="mt-1 text-xs text-navy-foreground/75">
          Free unlimited guided chat. Use daily Analysis credits for image doubts, voice notes &amp; mastery checks.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => void navigate({ to: "/learn", search: { mode: "learn" } })}
            className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:brightness-110"
          >
            Start Learning →
          </button>
          <button
            onClick={() => void navigate({ to: "/learn", search: { mode: "learn", attach: "image" } })}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky/35 bg-card/60 px-3.5 py-2 text-xs font-medium text-cyan transition hover:border-sky"
          >
            <Camera className="size-3.5" />
            Snap Doubt
          </button>
          <button
            onClick={() => void navigate({ to: "/learn", search: { mode: "learn", attach: "audio" } })}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky/35 bg-card/60 px-3.5 py-2 text-xs font-medium text-cyan transition hover:border-sky"
          >
            <Mic className="size-3.5" />
            Voice
          </button>
        </div>
      </div>

      {/* All 5 Learning Modes */}
      <section className="mt-4" aria-label="Learning modes">
        <div className="grid grid-cols-3 gap-2">
          <Link to="/learn" search={{ mode: "learn" }} className="tech-card rounded-2xl p-3 transition hover:border-sky/60">
            <GraduationCap className="size-5 text-cyan" />
            <p className="mt-2 text-xs font-semibold">Learn</p>
          </Link>
          <Link to="/learn" search={{ mode: "practice" }} className="tech-card rounded-2xl p-3 transition hover:border-sky/60">
            <Target className="size-5 text-cyan" />
            <p className="mt-2 text-xs font-semibold">Practice</p>
          </Link>
          <Link to="/learn" search={{ mode: "hint" }} className="tech-card rounded-2xl p-3 transition hover:border-sky/60">
            <Lightbulb className="size-5 text-cyan" />
            <p className="mt-2 text-xs font-semibold">Hint</p>
          </Link>
          <Link to="/learn" search={{ mode: "revision" }} className="tech-card rounded-2xl p-3 transition hover:border-sky/60">
            <RotateCcw className="size-5 text-cyan" />
            <p className="mt-2 text-xs font-semibold">Revision</p>
          </Link>
          <Link to="/learn" search={{ mode: "explain" }} className="tech-card col-span-2 flex items-center gap-3 rounded-2xl p-3 transition hover:border-sky/60">
            <BookOpenText className="size-5 shrink-0 text-cyan" />
            <span>
              <span className="block text-xs font-semibold">Simple Explain</span>
              <span className="text-[11px] text-muted-foreground">Analogies + spoken read aloud</span>
            </span>
          </Link>
        </div>
      </section>

      {/* Progress & Mastery Analytics */}
      <section className="mt-4 grid grid-cols-3 gap-2 text-center" aria-label="Your progress">
        <div className="tech-card rounded-2xl py-3">
          <p className="text-lg font-bold text-cyan">{s.avgUnderstanding ? `${s.avgUnderstanding}%` : "—"}</p>
          <p className="text-[11px] text-muted-foreground">Avg Mastery</p>
        </div>
        <div className="tech-card rounded-2xl py-3">
          <p className="text-lg font-bold text-cyan">{done}/{s.sessions.length}</p>
          <p className="text-[11px] text-muted-foreground">Completed</p>
        </div>
        <div className="tech-card rounded-2xl py-3">
          <p className="text-lg font-bold text-cyan">{s.totalHints}</p>
          <p className="text-[11px] text-muted-foreground">Hints Used</p>
        </div>
      </section>

      {/* Weak Concepts to Revise */}
      {s.weakConcepts.length > 0 && (
        <section className="tech-card mt-4 rounded-2xl p-4" aria-label="Weak concepts">
          <div className="mb-2.5 flex items-center gap-2">
            <AlertCircle className="size-4 text-sky" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">Concepts to revise</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {s.weakConcepts.slice(0, 6).map((concept) => (
              <Link
                key={concept}
                to="/chat"
                search={{ q: `Revise ${concept}`, mode: "revision" }}
                className="hud-pill rounded-full px-3 py-1 text-xs font-medium text-cyan transition hover:border-sky"
              >
                {concept} →
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recent Learning History */}
      <section className="mt-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-bold">Recent sessions</h2>
          {s.sessions.length > 0 && (
            <Link to="/history" className="flex items-center text-xs font-medium text-cyan">
              <History className="mr-1 size-3.5" />
              View all
              <ChevronRight className="size-3.5" />
            </Link>
          )}
        </div>
        {s.sessions.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
            <BookOpen className="mx-auto mb-2 size-5" />
            No sessions yet. Type, speak, or snap a photo to start learning!
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {s.sessions.slice(0, 5).map((x) => (
              <SessionRow key={x.id} session={x} />
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
