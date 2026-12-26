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
  MessageSquareHeart,
  Mic,
  RotateCcw,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { NeuralOrb3D } from "@/components/NeuralOrb3D";
import { SessionRow } from "@/components/SessionRow";
import { Tilt3D } from "@/components/Tilt3D";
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
  const fullName = (typeof displayName === "string" && displayName.trim()) || user?.email || "Student";
  const first = fullName.split(/\s+/)[0] || "Student";
  const lang = LANGS.find((l) => l.id === s.lang)?.label ?? "English";
  const level = LEVELS.find((l) => l.id === s.level)?.label ?? "Beginner";
  const done = s.sessions.filter((x) => x.completed).length;

  const chip = "hud-pill flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-foreground transition hover:border-sky/60";

  return (
    <AppShell showNav>
      {/* Top Greeting Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Assistant size={42} />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight">Hello, {first}!</h1>
            <p className="truncate text-xs text-sky/80">Let&apos;s learn something new today!</p>
          </div>
        </div>
        <Link
          to="/settings"
          aria-label="Settings"
          className="holo-card grid size-10 shrink-0 place-items-center rounded-full text-cyan transition hover:border-sky/70"
        >
          <Settings className="size-4.5" />
        </Link>
      </div>

      {/* Glowing Student Profile Strip with Rotating Neon Ring */}
      <Link
        to="/settings"
        className="holo-card holo-sheen mt-4 flex items-center justify-between gap-3 rounded-2xl p-3.5 transition hover:border-sky/70 active:scale-[0.99]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="neon-avatar-ring relative grid size-12 shrink-0 place-items-center rounded-full">
            <span className="grid size-full place-items-center rounded-full bg-[#06122c] text-base font-bold text-cyan">
              {first.charAt(0).toUpperCase()}
            </span>
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">{fullName}</p>
            {user?.email && user.email !== fullName && (
              <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
            )}
            <p className="mt-0.5 text-[11px] font-medium text-cyan">
              {s.sessions.length} sessions · {s.avgUnderstanding ? `${s.avgUnderstanding}% avg mastery` : "Ready to start"}
            </p>
          </div>
        </div>
        <ChevronRight className="size-4.5 shrink-0 text-sky/80" />
      </Link>

      {/* Dual Telemetry Pills: Unlimited Free + Analysis Credits */}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <div className="holo-card flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
          <InfinityIcon className="size-5 shrink-0 text-sky" />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-foreground">Unlimited</p>
            <p className="truncate text-[10px] text-sky/75">Free Access</p>
          </div>
        </div>
        <div className="holo-card flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
          <Zap className="size-5 shrink-0 text-cyan" />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-cyan">
              {s.analysisCreditsRemaining ?? s.analysisCreditsLimit}/{s.analysisCreditsLimit}
            </p>
            <p className="truncate text-[10px] text-sky/75">Analysis Today</p>
          </div>
        </div>
      </div>

      {/* Compact Status Chips */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <Link to="/language" className={chip}>
          <Globe className="size-3 text-cyan" />
          {lang}
        </Link>
        <Link to="/level" className={chip}>
          <TrendingUp className="size-3 text-cyan" />
          {level}
        </Link>
        <span className="hud-pill flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-sky">
          <Cpu className="size-3" />
          {health ? providerLabel(health.active_provider) : "Offline"}
        </span>
      </div>

      {/* Install Mobile App Banner (Web only) */}
      {canInstall && !installed && (
        <button
          onClick={() => void install()}
          className="holo-card mt-3 flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition hover:border-sky/60"
        >
          <span className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/20 text-cyan">
              <Download className="size-4.5" />
            </span>
            <span>
              <span className="block text-xs font-bold">Install Socratic AI App</span>
              <span className="block text-[11px] text-muted-foreground">Full-screen experience on your phone</span>
            </span>
          </span>
          <span className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">Install</span>
        </button>
      )}

      {/* Epic Sci-Fi Robot Hero Card with Generated Hologram Artwork + Live 3D Orb & Tilt3D */}
      <Tilt3D className="mt-4 rounded-3xl" maxTilt={7}>
        <div className="holo-card holo-sheen relative min-h-[168px] overflow-hidden rounded-3xl border border-sky/45">
          <NeuralOrb3D
            size={130}
            interactive={false}
            intensity={0.55}
            className="pointer-events-none absolute -right-6 -top-8 opacity-75"
          />
          <img
            src="/images/socra-hero.webp"
            alt="Socra AI robot holding holographic book"
            className="animate-float-slow pointer-events-none absolute -left-3 bottom-0 h-[112%] w-auto max-w-none object-contain object-left opacity-95"
          />
          {/* Gradient veil for crystal-clear right-side text legibility */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: "linear-gradient(95deg, rgba(4,10,24,0.08) 0%, rgba(4,10,24,0.55) 42%, rgba(4,10,24,0.92) 72%, rgba(4,10,24,0.96) 100%)",
            }}
          />
          <div className="relative z-10 ml-auto flex w-[60%] flex-col items-end justify-center px-4 py-5 text-right">
            <p className="text-base font-bold leading-snug text-white">
              Ask, Snap, or Speak Your Doubt!
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-sky/80">
              Free unlimited guided learning with Socratic AI.
            </p>
            <button
              onClick={() => void navigate({ to: "/learn", search: { mode: "learn" } })}
              className="glow mt-3 rounded-full bg-gradient-to-r from-primary to-sky px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 active:scale-95"
            >
              Start Learning →
            </button>
            <div className="mt-2 flex gap-1.5">
              <button
                onClick={() => void navigate({ to: "/learn", search: { mode: "learn", attach: "image" } })}
                className="inline-flex items-center gap-1 rounded-full border border-sky/35 bg-[#051029]/80 px-2.5 py-1 text-[10px] font-semibold text-cyan transition hover:border-sky"
              >
                <Camera className="size-3" />
                Snap
              </button>
              <button
                onClick={() => void navigate({ to: "/learn", search: { mode: "learn", attach: "audio" } })}
                className="inline-flex items-center gap-1 rounded-full border border-sky/35 bg-[#051029]/80 px-2.5 py-1 text-[10px] font-semibold text-cyan transition hover:border-sky"
              >
                <Mic className="size-3" />
                Voice
              </button>
            </div>
          </div>
        </div>
      </Tilt3D>

      {/* Dedicated Playful Free Chat Block with 3D Tilt */}
      <section className="mt-3.5" aria-label="Free Chat">
        <Tilt3D className="rounded-2xl" maxTilt={6}>
          <Link
            to="/chat"
            search={{ mode: "free", free: "1" }}
            className="free-chat-card holo-sheen group flex items-center justify-between gap-3 rounded-2xl p-3.5 transition hover:brightness-110 active:scale-[0.99]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-sky/35 bg-primary/25 text-cyan shadow-[0_0_16px_rgba(56,189,248,0.28)]">
                <MessageSquareHeart className="size-5.5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-bold tracking-tight text-foreground">Free Chat</p>
                  <span className="free-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    <Sparkles className="size-2.5" />
                    ∞ Free
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  No study stress — chill banter &amp; playful vibe chat
                </p>
              </div>
            </div>
            <span className="grid size-8.5 shrink-0 place-items-center rounded-full bg-primary/20 text-cyan transition group-hover:translate-x-0.5 group-hover:bg-primary group-hover:text-white">
              <ChevronRight className="size-4" />
            </span>
          </Link>
        </Tilt3D>
      </section>

      {/* Study Modes 2x2 Futuristic Glass Grid + Revision */}
      <section className="mt-4" aria-label="Learning modes">
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky/85">Study Modes</p>
          <Link to="/modes" className="flex items-center text-[11px] font-semibold text-cyan hover:underline">
            View all <ChevronRight className="size-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Link to="/learn" search={{ mode: "learn" }} className="holo-card flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-sky/75 active:scale-[0.98]">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-sky/30 bg-sky/10 text-cyan">
              <GraduationCap className="size-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold">Learn</span>
              <span className="block truncate text-[10px] text-muted-foreground">Concepts</span>
            </span>
          </Link>
          <Link to="/learn" search={{ mode: "practice" }} className="holo-card flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-sky/75 active:scale-[0.98]">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-indigo-400/35 bg-indigo-500/15 text-sky">
              <Target className="size-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold">Practice</span>
              <span className="block truncate text-[10px] text-muted-foreground">Questions</span>
            </span>
          </Link>
          <Link to="/learn" search={{ mode: "explain" }} className="holo-card flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-sky/75 active:scale-[0.98]">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-cyan/35 bg-cyan/10 text-cyan">
              <BookOpenText className="size-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold">Simple Explain</span>
              <span className="block truncate text-[10px] text-muted-foreground">Easy analogies</span>
            </span>
          </Link>
          <Link to="/learn" search={{ mode: "hint" }} className="holo-card flex items-center gap-3 rounded-2xl p-3.5 transition hover:border-sky/75 active:scale-[0.98]">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-300">
              <Lightbulb className="size-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold">Hint</span>
              <span className="block truncate text-[10px] text-muted-foreground">Need a nudge?</span>
            </span>
          </Link>
          <Link to="/learn" search={{ mode: "revision" }} className="holo-card col-span-2 flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 transition hover:border-sky/75 active:scale-[0.99]">
            <span className="flex items-center gap-3">
              <span className="grid size-8.5 shrink-0 place-items-center rounded-xl border border-sky/30 bg-sky/10 text-cyan">
                <RotateCcw className="size-4" />
              </span>
              <span>
                <span className="block text-xs font-bold">Revision Mode</span>
                <span className="block text-[10px] text-muted-foreground">Active recall on past concepts</span>
              </span>
            </span>
            <ChevronRight className="size-4 text-sky/70" />
          </Link>
        </div>
      </section>

      {/* Progress & Mastery Analytics */}
      <section className="mt-4 grid grid-cols-3 gap-2 text-center" aria-label="Your progress">
        <div className="holo-card rounded-2xl py-3">
          <p className="text-lg font-bold text-cyan text-glow">{s.avgUnderstanding ? `${s.avgUnderstanding}%` : "—"}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Mastery</p>
        </div>
        <div className="holo-card rounded-2xl py-3">
          <p className="text-lg font-bold text-sky">{done}/{s.sessions.length}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Completed</p>
        </div>
        <div className="holo-card rounded-2xl py-3">
          <p className="text-lg font-bold text-cyan">{s.totalHints}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Hints</p>
        </div>
      </section>

      {/* Weak Concepts to Revise */}
      {s.weakConcepts.length > 0 && (
        <section className="holo-card mt-4 rounded-2xl p-4" aria-label="Weak concepts">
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
          <p className="holo-card mt-3 rounded-2xl border-dashed p-5 text-center text-xs text-muted-foreground">
            <BookOpen className="mx-auto mb-2 size-5 text-cyan" />
            No sessions yet. Type, speak, or snap a photo to start learning!
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {s.sessions.slice(0, 4).map((x) => (
              <SessionRow key={x.id} session={x} />
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
