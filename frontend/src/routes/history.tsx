import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Calendar, Sparkles, Trophy } from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SessionRow } from "@/components/SessionRow";
import { Tilt3D } from "@/components/Tilt3D";
import { pageHead } from "@/lib/seo";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/history")({
  head: () => pageHead("Your Progress", "Track your mastery ring, completed sessions, and learning history."),
  component: HistoryPage,
});

type Filter = "all" | "completed" | "active" | "revise";

function MasteryRing({ score }: { score: number }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circ - (clamped / 100) * circ;
  return (
    <div className="relative grid size-24 shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90 drop-shadow-[0_0_12px_rgba(34,211,238,0.45)]">
        <defs>
          <linearGradient id="masteryGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="60%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#818cf8" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} stroke="rgba(56,189,248,0.16)" strokeWidth="9" fill="none" />
        <circle
          cx="50"
          cy="50"
          r={r}
          stroke="url(#masteryGrad)"
          strokeWidth="9"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circ}
          className="animate-ring-draw"
          style={{
            ["--ring-circ" as string]: `${circ}`,
            ["--ring-offset" as string]: `${offset}`,
          }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-cyan text-glow">{clamped}%</span>
        <span className="text-[9px] uppercase tracking-wider text-sky/75">Mastery</span>
      </div>
    </div>
  );
}

function HistoryPage() {
  const s = useAppState();
  const [filter, setFilter] = useState<Filter>("all");

  const done = s.sessions.filter((x) => x.completed).length;
  const filtered = s.sessions.filter((x) => {
    if (filter === "completed") return x.completed;
    if (filter === "active") return !x.completed;
    if (filter === "revise") return (x.weakConcepts?.length ?? 0) > 0;
    return true;
  });

  const tabs: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "completed", label: "Completed" },
    { id: "active", label: "In Progress" },
    { id: "revise", label: "To Revise" },
  ];

  return (
    <AppShell back showNav title="Your Progress">
      {/* Animated Mastery Ring Summary with 3D Tilt */}
      <Tilt3D className="mb-4 rounded-3xl" maxTilt={6}>
        <div className="holo-card holo-sheen flex items-center gap-4 rounded-3xl p-4">
        <MasteryRing score={s.avgUnderstanding || 0} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="holo-card flex items-center gap-2.5 rounded-xl px-3 py-2">
            <Calendar className="size-4 text-cyan" />
            <div className="min-w-0">
              <p className="text-sm font-bold leading-none">{s.sessions.length}</p>
              <p className="text-[10px] text-muted-foreground">Total Sessions</p>
            </div>
          </div>
          <div className="holo-card flex items-center gap-2.5 rounded-xl px-3 py-2">
            <Trophy className="size-4 text-amber-300" />
            <div className="min-w-0">
              <p className="text-sm font-bold leading-none">{done} done</p>
              <p className="text-[10px] text-muted-foreground">{s.totalHints} hints used</p>
            </div>
          </div>
        </div>
        </div>
      </Tilt3D>

      {s.avgUnderstanding >= 75 && (
        <div className="free-chat-card mb-4 flex items-center gap-3 rounded-2xl px-4 py-3 text-xs">
          <Sparkles className="size-5 shrink-0 text-amber-300" />
          <div>
            <p className="font-bold text-foreground">You&apos;re doing great!</p>
            <p className="text-[11px] text-muted-foreground">Keep learning — mastery builds one question at a time.</p>
          </div>
        </div>
      )}

      {s.sessions.length === 0 ? (
        <div className="holo-card rounded-2xl border-dashed p-6 text-center text-sm text-muted-foreground">
          <BookOpen className="mx-auto mb-2 size-5 text-cyan" />
          No saved conversations yet.
          <Link to="/learn" search={{ mode: "learn" }} className="glow mt-4 block rounded-2xl bg-primary py-3 font-semibold text-primary-foreground">
            Start learning
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-3.5 flex gap-1.5 overflow-x-auto pb-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${filter === tab.id ? "border-sky bg-primary text-primary-foreground shadow-[0_0_12px_rgba(56,189,248,0.4)]" : "border-sky/20 bg-card/80 text-muted-foreground"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {filtered.length === 0 ? (
            <p className="holo-card rounded-2xl border-dashed p-5 text-center text-sm text-muted-foreground">
              No sessions match this filter.
            </p>
          ) : (
            <ul className="space-y-2">
              {filtered.map((x) => (
                <SessionRow key={x.id} session={x} />
              ))}
            </ul>
          )}
        </>
      )}
    </AppShell>
  );
}
