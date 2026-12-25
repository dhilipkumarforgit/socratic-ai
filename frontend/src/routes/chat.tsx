import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookOpenText, CheckCircle2, Flame, Lightbulb, Send, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { RichText } from "@/components/RichText";
import {
  providerLabel,
  sendTutorMessage,
  startTutor,
  type ApiTutorMessage,
  type Mode,
  type TutorAction,
  type TutorResponse,
} from "@/lib/api";
import { MODES } from "@/lib/options";
import { pageHead } from "@/lib/seo";
import { getState, loadSession, saveSession, useAppState } from "@/lib/store";

export const Route = createFileRoute("/chat")({
  validateSearch: z.object({ q: z.string().optional(), mode: z.string().optional(), id: z.string().optional() }),
  head: () => pageHead("Tutor chat", "Learn with Socra, your Socratic AI guide."),
  component: Chat,
});

interface ChatState {
  sessionId: string;
  question: string;
  topic: string;
  subject: string;
  mode: Mode;
  hintLevel: number;
  hintsUsed: number;
  misses: number;
  streak: number;
  stepIdx: number;
  understandingScore: number;
  conceptsCovered: string[];
  weakConcepts: string[];
  provider: string;
  model: string;
  done: boolean;
}

function Chat() {
  const { q, mode: rawMode, id } = Route.useSearch();
  const navigate = useNavigate();
  const ready = useAppState().ready;
  const [mode, setMode] = useState<Mode>(MODES.some((m) => m.id === rawMode) ? (rawMode as Mode) : "learn");
  const [tutor, setTutor] = useState<ChatState | null>(null);
  const [msgs, setMsgs] = useState<ApiTutorMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [missing, setMissing] = useState(false);
  const activeId = useRef("");
  const bottom = useRef<HTMLDivElement>(null);

  const toChatState = (res: TutorResponse, questionText: string, activeMode: Mode): ChatState => ({
    sessionId: res.session_id,
    question: questionText,
    topic: res.topic,
    subject: res.subject,
    mode: activeMode,
    hintLevel: res.hint_level,
    hintsUsed: res.hints_used,
    misses: res.misses,
    streak: res.streak,
    stepIdx: res.step_idx,
    understandingScore: res.understanding_score,
    conceptsCovered: res.concepts_covered,
    weakConcepts: res.weak_concepts,
    provider: res.provider,
    model: res.model,
    done: res.done,
  });

  useEffect(() => {
    if (!ready) return;
    if (id) {
      if (activeId.current === id) return;
      activeId.current = id;
      setStatus("Loading conversation…");
      void loadSession(id).then((saved) => {
        if (activeId.current !== id) return;
        setStatus(null);
        if (!saved?.tutorState) {
          setMissing(true);
          return;
        }
        const raw = saved.tutorState as Partial<ChatState>;
        setMode(saved.mode);
        setMsgs((saved.messages as ApiTutorMessage[]) ?? []);
        setTutor({
          sessionId: saved.id,
          question: saved.question,
          topic: raw.topic ?? saved.question,
          subject: raw.subject ?? "General",
          mode: saved.mode,
          hintLevel: raw.hintLevel ?? 0,
          hintsUsed: raw.hintsUsed ?? 0,
          misses: raw.misses ?? 0,
          streak: raw.streak ?? 0,
          stepIdx: raw.stepIdx ?? 0,
          understandingScore: raw.understandingScore ?? 50,
          conceptsCovered: raw.conceptsCovered ?? [],
          weakConcepts: raw.weakConcepts ?? [],
          provider: raw.provider ?? "local_fallback",
          model: raw.model ?? "socratic-pedagogy-v1",
          done: Boolean(raw.done),
        });
      });
      return;
    }

    if (activeId.current) return;
    if (!q) {
      void navigate({ to: "/learn", search: { mode } });
      return;
    }
    const newId = crypto.randomUUID();
    activeId.current = newId;
    const st = getState();
    setMsgs([{ role: "student", text: q }]);
    setStatus("Thinking like a tutor…");
    setErrorMsg("");

    void startTutor({ question: q, mode, level: st.level, language: st.lang, session_id: newId })
      .then((res) => {
        const nextState = toChatState(res, q, mode);
        const nextMsgs: ApiTutorMessage[] = [
          { role: "student", text: q },
          {
            role: "ai",
            text: res.reply,
            kind: res.kind,
            hintLevel: res.hint_level,
            ...(res.summary ? { summary: res.summary } : {}),
          },
        ];
        setTutor(nextState);
        setMsgs(nextMsgs);
        setSuggestions(res.suggestions ?? []);
        saveSession(
          {
            id: nextState.sessionId,
            topic: nextState.topic,
            subject: nextState.subject,
            question: nextState.question,
            mode: nextState.mode,
            completed: nextState.done,
            hintsUsed: nextState.hintsUsed,
            understandingScore: nextState.understandingScore,
            weakConcepts: nextState.weakConcepts,
          },
          nextMsgs,
          nextState as unknown as Record<string, unknown>,
        );
        void navigate({ to: "/chat", search: { id: newId }, replace: true });
      })
      .catch((err) => {
        activeId.current = "";
        setErrorMsg(err instanceof Error ? err.message : "Could not reach Socratic AI backend.");
      })
      .finally(() => setStatus(null));
  }, [ready, id, q, mode, navigate]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, status]);

  const sendAction = (action: TutorAction, studentLabel?: string) => {
    if (!tutor || status) return;
    const text = (studentLabel ?? input).trim();
    if (action === "answer" && !text) {
      setErrorMsg("Please type your thought or answer first.");
      return;
    }

    setErrorMsg("");
    const prevSuggestions = suggestions;
    setSuggestions([]);
    const historyForApi = msgs.slice(-12).map((m) => ({ role: m.role, text: m.text, kind: m.kind }));
    const updatedMsgs: ApiTutorMessage[] =
      action === "end"
        ? msgs
        : [
            ...msgs,
            {
              role: "student",
              text:
                action === "hint"
                  ? "Can I get a hint?"
                  : action === "explain"
                    ? "Please explain this simply."
                    : action === "check_understanding"
                      ? "Check my understanding!"
                      : text,
            },
          ];

    setMsgs(updatedMsgs);
    if (action === "answer") setInput("");
    setStatus(
      action === "hint"
        ? "Preparing progressive hint…"
        : action === "explain"
          ? "Simplifying with an analogy…"
          : action === "check_understanding"
            ? "Creating understanding check…"
            : action === "end"
              ? "Building mastery summary…"
              : "Analysing your thinking…",
    );

    const st = getState();
    void sendTutorMessage({
      session_id: tutor.sessionId,
      question: tutor.question,
      topic: tutor.topic,
      subject: tutor.subject,
      mode: tutor.mode,
      level: st.level,
      language: st.lang,
      user_message: action === "answer" ? text : "",
      action,
      history: historyForApi,
      hint_level: tutor.hintLevel,
      hints_used: tutor.hintsUsed,
      misses: tutor.misses,
      streak: tutor.streak,
      step_idx: tutor.stepIdx,
      concepts_covered: tutor.conceptsCovered,
      weak_concepts: tutor.weakConcepts,
      understanding_score: tutor.understandingScore,
    })
      .then((res) => {
        const nextState = toChatState(res, tutor.question, tutor.mode);
        const finalMsgs: ApiTutorMessage[] = [
          ...updatedMsgs,
          {
            role: "ai",
            text: res.reply,
            kind: res.kind,
            hintLevel: res.hint_level,
            ...(res.summary ? { summary: res.summary } : {}),
          },
        ];
        setTutor(nextState);
        setMsgs(finalMsgs);
        setSuggestions(res.suggestions ?? []);
        saveSession(
          {
            id: nextState.sessionId,
            topic: nextState.topic,
            subject: nextState.subject,
            question: nextState.question,
            mode: nextState.mode,
            completed: nextState.done,
            hintsUsed: nextState.hintsUsed,
            understandingScore: nextState.understandingScore,
            weakConcepts: nextState.weakConcepts,
          },
          finalMsgs,
          nextState as unknown as Record<string, unknown>,
        );
      })
      .catch((err) => {
        setMsgs(msgs);
        setSuggestions(prevSuggestions);
        if (action === "answer") setInput(text);
        setErrorMsg(err instanceof Error ? err.message : "Could not reach Socratic AI backend.");
      })
      .finally(() => setStatus(null));
  };

  const busy = !tutor || Boolean(status);
  const done = Boolean(tutor?.done);
  const nextHintLabel = tutor && tutor.hintLevel >= 2 ? "Hint 3/3 (Explain)" : `Hint (${Math.min((tutor?.hintLevel ?? 0) + 1, 3)}/3)`;
  const pill =
    "flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground transition hover:border-sky/60 disabled:opacity-50";

  return (
    <AppShell
      back
      title=""
      right={
        <button
          onClick={() => (tutor && !done ? sendAction("end") : void navigate({ to: "/dashboard" }))}
          className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold transition hover:border-sky/50"
        >
          <Square className="size-3" />
          {done || !tutor ? "Done" : "End Session"}
        </button>
      }
      footer={
        missing ? null : (
          <div className="sticky bottom-0 border-t border-border bg-background/92 px-4 pb-4 pt-3 backdrop-blur">
            {!done && (
              <>
                {suggestions.length > 0 && !status && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {suggestions.map((sug) => (
                      <button
                        key={sug}
                        disabled={busy}
                        onClick={() => sendAction("answer", sug)}
                        className="rounded-full border border-sky/30 bg-card px-3 py-1 text-xs text-cyan transition hover:bg-primary/15"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  <button disabled={busy} onClick={() => sendAction("hint")} className={pill}>
                    <Lightbulb className="size-3.5 text-cyan" />
                    {nextHintLabel}
                  </button>
                  <button disabled={busy} onClick={() => sendAction("explain")} className={pill}>
                    <BookOpenText className="size-3.5 text-cyan" />
                    Explain
                  </button>
                  <button disabled={busy} onClick={() => sendAction("check_understanding")} className={pill}>
                    <CheckCircle2 className="size-3.5 text-sky" />
                    Check Me
                  </button>
                </div>
              </>
            )}

            {errorMsg && (
              <p role="alert" className="mb-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {errorMsg}
              </p>
            )}

            {done ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => void navigate({ to: "/dashboard" })}
                  className="rounded-2xl border border-border bg-card py-3 text-sm font-semibold"
                >
                  Dashboard
                </button>
                <button
                  onClick={() => void navigate({ to: "/learn", search: { mode } })}
                  className="glow rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
                >
                  New Session
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendAction("answer");
                }}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"
              >
                <input
                  aria-label="Your answer"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setErrorMsg("");
                  }}
                  placeholder="Type your thought or answer…"
                  className="rounded-full border border-input bg-card px-4 py-3 text-sm outline-hidden focus:border-sky"
                />
                <button
                  aria-label="Send"
                  disabled={busy}
                  className="glow grid size-11 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
                >
                  <Send className="size-4.5" />
                </button>
              </form>
            )}
          </div>
        )
      }
    >
      {/* Live AI Tutor Header */}
      <div className="-mt-2 mb-4 flex items-center justify-between gap-2 rounded-2xl border border-border bg-card px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Assistant size={36} live={Boolean(status)} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">
              Socra <span className="text-[11px] font-normal text-cyan">· {tutor ? providerLabel(tutor.provider) : "Connecting…"}</span>
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {MODES.find((m) => m.id === mode)?.label} mode{tutor ? ` · ${tutor.subject}` : ""}
            </p>
          </div>
        </div>
        {tutor && (
          <div className="flex shrink-0 items-center gap-1.5">
            {tutor.streak > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-sky">
                <Flame className="size-3" />
                {tutor.streak}
              </span>
            )}
            <span className="rounded-full border border-sky/30 bg-navy px-2.5 py-0.5 text-[11px] font-semibold text-cyan">
              {tutor.understandingScore}%
            </span>
          </div>
        )}
      </div>

      {missing ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          This conversation could not be found. It may have been deleted.
          <Link to="/dashboard" className="mt-4 block rounded-2xl bg-primary py-3 font-semibold text-primary-foreground">
            Back to dashboard
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {msgs.map((m, i) => (
            <Bubble key={i} m={m} />
          ))}
          {status && (
            <div className="flex w-fit items-center gap-2 rounded-2xl rounded-tl-sm border border-border bg-bubble-ai px-4 py-3 text-xs text-muted-foreground">
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="size-1.5 animate-bounce rounded-full bg-sky" style={{ animationDelay: `${i * 120}ms` }} />
                ))}
              </span>
              {status}
            </div>
          )}
          <div ref={bottom} />
        </div>
      )}
    </AppShell>
  );
}

function Bubble({ m }: { m: ApiTutorMessage }) {
  if (m.role === "student") {
    return (
      <div className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-2xl rounded-tr-sm bg-bubble-student px-4 py-2.5 text-sm text-primary-foreground animate-in fade-in slide-in-from-right-2">
        {m.text}
      </div>
    );
  }
  const tag =
    m.kind === "hint"
      ? `💡 Progressive Hint${m.hintLevel ? ` (${m.hintLevel}/3)` : ""}`
      : m.kind === "explain"
        ? "📘 Simple Explanation"
        : m.kind === "check"
          ? "✅ Understanding Check"
          : m.kind === "summary"
            ? "🎯 Mastery Summary"
            : null;

  return (
    <div className="w-fit max-w-[92%] rounded-2xl rounded-tl-sm border border-border bg-bubble-ai px-4 py-3 text-sm leading-relaxed animate-in fade-in slide-in-from-left-2">
      {tag && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-cyan">{tag}</p>}
      <RichText text={m.text} />
      {m.summary && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-border bg-muted/80 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-foreground">{m.summary.topic}</span>
            <span className="rounded-full bg-primary/20 px-2.5 py-0.5 font-semibold text-cyan">
              {m.summary.score}% · {m.summary.mastery_label}
            </span>
          </div>
          <p className="text-muted-foreground">
            <b className="text-foreground">Core concept:</b> {m.summary.concept}
          </p>
          {m.summary.points.length > 0 && (
            <div>
              <b className="text-foreground">Key takeaways:</b>
              <ul className="ml-4 mt-1 list-disc space-y-0.5 text-muted-foreground">
                {m.summary.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </div>
          )}
          {m.summary.understood.length > 0 && (
            <div>
              <b className="text-foreground">What you mastered:</b>
              <ul className="ml-4 mt-1 list-disc space-y-0.5 text-cyan">
                {m.summary.understood.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>
          )}
          {m.summary.weak_areas.length > 0 && (
            <div>
              <b className="text-foreground">Revise next:</b>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {m.summary.weak_areas.map((w) => (
                  <span key={w} className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                    {w}
                  </span>
                ))}
              </div>
            </div>
          )}
          <p className="rounded-lg bg-card p-2.5 text-muted-foreground">
            <b className="text-foreground">Practice challenge:</b> {m.summary.practice}
          </p>
        </div>
      )}
    </div>
  );
}
