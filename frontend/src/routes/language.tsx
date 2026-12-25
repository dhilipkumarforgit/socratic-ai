import { createFileRoute } from "@tanstack/react-router";
import { AppShell, OptionCard } from "@/components/AppShell";
import { LANGS } from "@/lib/i18n";
import { setState, useAppState } from "@/lib/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/language")({
  head: () => pageHead("Language", "Choose your tutor's language."),
  component: Language,
});

function Language() {
  const s = useAppState();
  return (
    <AppShell back title="Language">
      <p className="mb-4 text-sm text-muted-foreground">Currently: <b className="text-foreground">{LANGS.find((l) => l.id === s.lang)?.label}</b>. Your tutor's feedback, hints and prompts use this language.</p>
      <div className="space-y-3">
        {LANGS.map((l) => <OptionCard key={l.id} active={s.lang === l.id} onClick={() => setState({ lang: l.id })} title={l.label} desc={l.native} />)}
      </div>
      <p className="mt-5 text-xs text-muted-foreground">Live Gemini AI responds in all 7 languages: English, Tamil, Tanglish, Hindi, Malayalam, Kannada &amp; Telugu — including Read Aloud!</p>
    </AppShell>
  );
}
