import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { LANGS } from "@/lib/i18n";
import { LEVELS, MODES, SUGGESTIONS } from "@/lib/options";
import { pageHead } from "@/lib/seo";
import { getState, setState, useAppState, type Lang, type Level, type Mode } from "@/lib/store";
import { detectSubject } from "@/lib/topics";

export const Route = createFileRoute("/learn")({
  validateSearch: z.object({ mode: z.string().optional() }),
  head: () => pageHead("Start Learning", "Ask any question and learn through guided thinking."),
  component: Learn,
});

function Learn() {
  const { mode: rawMode } = Route.useSearch();
  const initialMode: Mode = MODES.some((m) => m.id === rawMode) ? (rawMode as Mode) : "learn";
  const [mode, setMode] = useState<Mode>(initialMode);
  const s = useAppState();
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");
  const modeInfo = MODES.find((m) => m.id === mode);
  const past = [...new Set([...s.weakConcepts, ...s.sessions.map((x) => x.topic)])].slice(0, 6);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (mode === "revision" && !question) setQuestion(getState().weakConcepts[0] ?? getState().sessions[0]?.topic ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const start = () => {
    if (!question.trim()) return setError("Please enter a question to continue.");
    void navigate({ to: "/chat", search: { q: question.trim(), mode } });
  };
  const sel = "w-full rounded-xl border border-input bg-card px-3 py-3 text-sm outline-hidden focus:border-sky";

  return (
    <AppShell back title={modeInfo?.label === "Learn" ? "Ask Socra" : `${modeInfo?.label} Mode`}>
      {/* Quick 5-mode switcher */}
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${mode === m.id ? "border-sky bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-sky/50"}`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <p className="mb-3 text-sm text-muted-foreground">{modeInfo?.desc}</p>
      <textarea
        value={question}
        onChange={(e) => {
          setQuestion(e.target.value);
          setError("");
        }}
        placeholder="Ask about any subject — Physics, Maths, C, Python, AI, Biology, English…"
        rows={4}
        className="w-full resize-none rounded-2xl border border-input bg-card p-4 text-base outline-hidden focus:border-sky focus:ring-3 focus:ring-sky/20"
        aria-label="Your question"
      />

      <div className="mt-3 flex flex-wrap gap-2">
        {(mode === "revision" && past.length ? past : SUGGESTIONS).map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuestion(q);
              setError("");
            }}
            className="rounded-full border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground transition hover:border-sky/50"
          >
            {q}
          </button>
        ))}
      </div>

      <p className="mt-4 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground" aria-live="polite">
        {question.trim().length > 3 ? (
          <>
            Subject detected: <b className="text-cyan">{detectSubject(question)}</b> · No subject lock required.
          </>
        ) : (
          "All subjects are enabled by default. Socra adapts automatically to your question."
        )}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Level</span>
          <select className={sel} value={s.level} onChange={(e) => setState({ level: e.target.value as Level })}>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">Language</span>
          <select className={sel} value={s.lang} onChange={(e) => setState({ lang: e.target.value as Lang })}>
            {LANGS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <button onClick={start} className="glow mt-6 w-full rounded-2xl bg-primary py-3.5 font-semibold text-primary-foreground transition hover:brightness-110">
        Start {modeInfo?.label ?? "Learning"} →
      </button>
    </AppShell>
  );
}
