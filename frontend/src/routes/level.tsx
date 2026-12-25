import { createFileRoute } from "@tanstack/react-router";
import { AppShell, OptionCard } from "@/components/AppShell";
import { LEVELS } from "@/lib/options";
import { setState, useAppState } from "@/lib/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/level")({
  head: () => pageHead("Learning Level", "Choose how challenging your questions are."),
  component: LevelPage,
});

function LevelPage() {
  const s = useAppState();
  return (
    <AppShell back title="Learning Level">
      <div className="space-y-3">
        {LEVELS.map((l) => <OptionCard key={l.id} active={s.level === l.id} onClick={() => setState({ level: l.id })} title={l.label} desc={l.desc} />)}
      </div>
      <p className="mt-5 text-xs text-muted-foreground">The tutor also adapts during a session: answer well and questions get harder; struggle and they get simpler.</p>
    </AppShell>
  );
}
