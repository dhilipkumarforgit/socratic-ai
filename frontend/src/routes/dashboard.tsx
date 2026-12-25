import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  BookOpen,
  BookOpenText,
  ChevronRight,
  Cpu,
  Globe,
  GraduationCap,
  History,
  Lightbulb,
  RotateCcw,
  Settings,
  Target,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { SessionRow } from "@/components/SessionRow";
import { useAuth } from "@/integrations/auth/supabase-auth";
import { fetchHealth, providerLabel, type BackendHealth } from "@/lib/api";
import { LANGS } from "@/lib/i18n";
import { LEVELS } from "@/lib/options";
import { pageHead } from "@/lib/seo";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/dashboard")({
  head: () => pageHead("Dashboard", "Your Socratic AI learning dashboard."),
  component: Dashboard,
});

function Dashboard() {
  const s = useAppState();
  const { user } = useAuth();
  const [health, setHealth] = useState<BackendHealth | null>(null);

  useEffect(() => {
    void fetchHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const displayName = user?.user_metadata?.display_name || user?.displayName;
  const first = (typeof displayName === "string" ? displayName : user?.email)?.trim().split(/\s+/)[0] || "Student";
  const lang = LANGS.find((l) => l.id === s.lang)?.label ?? "English";
  const level = LEVELS.find((l) => l.id === s.level)?.label ?? "Beginner";
  const done = s.sessions.filter((x) => x.completed).length;

  const chip = "flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium transition hover:border-sky/50";
  const iconBtn = "grid size-10 place-items-center rounded-full border border-border bg-card transition hover:border-sky/50";

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">Hello, {first}!</h1>
          <p className="text-sm text-muted-foreground">Ready to discover something new?</p>
        </div>
        <div className="flex gap-1.5">
          <Link to="/settings" aria-label="Settings" className={iconBtn}>
            <Settings className="size-4.5" />
          </Link>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/language" className={chip}>
          <Globe className="size-3.5 text-cyan" />
          {lang}
        </Link>
        <Link to="/level" className={chip}>
          <TrendingUp className="size-3.5 text-cyan" />
          {level}
        </Link>
        <span className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <Cpu className="size-3.5 text-sky" />
          {health ? providerLabel(health.active_provider) : "Offline fallback"}
        </span>
      </div>

      <Link
        to="/learn"
        search={{ mode: "learn" }}
        className="glow mt-5 block overflow-hidden rounded-3xl border border-sky/25 bg-navy p-5 text-navy-foreground transition hover:border-sky/50"
      >
        <div className="flex items-center gap-3">
          <Assistant size={44} />
          <div>
            <p className="font-semibold">Socra</p>
            <p className="text-xs text-navy-foreground/75">
              <span className="mr-1.5 inline-block size-2 rounded-full bg-sky" />
              Socratic Tutor · All subjects ready
            </p>
          </div>
        </div>
        <p className="mt-4 text-xl font-bold">Ask Any Question</p>
        <p className="mt-1 text-sm text-navy-foreground/75">
          No subject lock — Maths, Physics, C, Python, AI, Biology, English &amp; more.
        </p>
        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Start Learning →
        </span>
      </Link>

      {/* All 5 Learning Modes */}
      <section className="mt-4" aria-label="Learning modes">
        <div className="grid grid-cols-3 gap-2.5">
          <Link to="/learn" search={{ mode: "learn" }} className="rounded-2xl border border-border bg-card p-3 transition hover:border-sky/50">
            <GraduationCap className="size-5 text-cyan" />
            <p className="mt-2 text-sm font-semibold">Learn</p>
          </Link>
          <Link to="/learn" search={{ mode: "practice" }} className="rounded-2xl border border-border bg-card p-3 transition hover:border-sky/50">
            <Target className="size-5 text-cyan" />
            <p className="mt-2 text-sm font-semibold">Practice</p>
          </Link>
          <Link to="/learn" search={{ mode: "hint" }} className="rounded-2xl border border-border bg-card p-3 transition hover:border-sky/50">
            <Lightbulb className="size-5 text-cyan" />
            <p className="mt-2 text-sm font-semibold">Hint</p>
          </Link>
          <Link to="/learn" search={{ mode: "revision" }} className="rounded-2xl border border-border bg-card p-3 transition hover:border-sky/50">
            <RotateCcw className="size-5 text-cyan" />
            <p className="mt-2 text-sm font-semibold">Revision</p>
          </Link>
          <Link to="/learn" search={{ mode: "explain" }} className="col-span-2 flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition hover:border-sky/50">
            <BookOpenText className="size-5 shrink-0 text-cyan" />
            <span>
              <span className="block text-sm font-semibold">Simple Explain</span>
              <span className="text-[11px] text-muted-foreground">Analogies + check question</span>
            </span>
          </Link>
        </div>
      </section>

      {/* Progress & Mastery Analytics */}
      <section className="mt-5 grid grid-cols-3 gap-2.5 text-center" aria-label="Your progress">
        <div className="rounded-2xl border border-border bg-card py-3">
          <p className="text-xl font-bold text-cyan">{s.avgUnderstanding ? `${s.avgUnderstanding}%` : "—"}</p>
          <p className="text-[11px] text-muted-foreground">Avg Mastery</p>
        </div>
        <div className="rounded-2xl border border-border bg-card py-3">
          <p className="text-xl font-bold text-cyan">{done}/{s.sessions.length}</p>
          <p className="text-[11px] text-muted-foreground">Completed</p>
        </div>
        <div className="rounded-2xl border border-border bg-card py-3">
          <p className="text-xl font-bold text-cyan">{s.totalHints}</p>
          <p className="text-[11px] text-muted-foreground">Hints Used</p>
        </div>
      </section>

      {/* Weak Concepts to Revise */}
      {s.weakConcepts.length > 0 && (
        <section className="mt-5 rounded-2xl border border-sky/25 bg-card p-4" aria-label="Weak concepts">
          <div className="mb-2.5 flex items-center gap-2">
            <AlertCircle className="size-4 text-sky" />
            <h2 className="text-sm font-semibold">Concepts to revise</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {s.weakConcepts.slice(0, 6).map((concept) => (
              <Link
                key={concept}
                to="/chat"
                search={{ q: `Revise ${concept}`, mode: "revision" }}
                className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground transition hover:border-sky"
              >
                {concept} →
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Recent Learning History */}
      <section className="mt-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-bold">Recent sessions</h2>
          {s.sessions.length > 0 && (
            <Link to="/history" className="flex items-center text-xs font-medium text-cyan">
              <History className="mr-1 size-3.5" />
              View all
              <ChevronRight className="size-3.5" />
            </Link>
          )}
        </div>
        {s.sessions.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
            <BookOpen className="mx-auto mb-2 size-5" />
            No sessions yet. Ask your first question to start building mastery!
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
