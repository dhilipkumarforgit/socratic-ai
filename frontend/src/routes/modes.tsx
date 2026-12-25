import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpenText, GraduationCap, Lightbulb, MessageSquareHeart, RotateCcw, Target } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MODES } from "@/lib/options";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/modes")({
  head: () => pageHead("Learning Modes", "Choose how you want to learn."),
  component: Modes,
});

const ICONS = { learn: GraduationCap, practice: Target, hint: Lightbulb, revision: RotateCcw, explain: BookOpenText, free: MessageSquareHeart };

function Modes() {
  return (
    <AppShell back title="Learning Modes">
      <div className="space-y-3">
        {MODES.map((m) => {
          const Icon = ICONS[m.id];
          return (
            <div key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-4">
              <span className="grid size-12 place-items-center rounded-xl bg-primary/15 text-cyan"><Icon className="size-6" /></span>
              <span className="min-w-0"><span className="block font-semibold">{m.label}</span><span className="text-sm text-muted-foreground">{m.desc}</span></span>
              <Link to="/learn" search={{ mode: m.id }} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Start</Link>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
