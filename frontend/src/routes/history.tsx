import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SessionRow } from "@/components/SessionRow";
import { pageHead } from "@/lib/seo";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/history")({
  head: () => pageHead("Learning history", "Reopen your previous Socratic AI conversations."),
  component: HistoryPage,
});

type Filter = "all" | "completed" | "active" | "revise";

function HistoryPage() {
  const s = useAppState();
  const [filter, setFilter] = useState<Filter>("all");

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
    <AppShell back title="Learning history">
      {s.sessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          <BookOpen className="mx-auto mb-2 size-5" />
          No saved conversations yet.
          <Link to="/learn" search={{ mode: "learn" }} className="mt-4 block rounded-2xl bg-primary py-3 font-semibold text-primary-foreground">
            Start learning
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${filter === tab.id ? "border-sky bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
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
