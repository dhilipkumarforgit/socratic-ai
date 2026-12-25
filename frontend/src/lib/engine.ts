// SOCRATIC AI — rule-based tutor engine (NOT a real AI model).
// The UI only talks to these functions, so a real model behind a secure server
// function can replace them later without changing screens.
import { t } from "./i18n";
import type { Lang, Level, Mode } from "./store";
import { findTopic, genericTopic, type Step, type Topic } from "./topics";

export interface Summary {
  topic: string;
  concept: string;
  points: string[];
  understood: string[];
  practice: string;
}

export interface Msg {
  role: "ai" | "student";
  text: string;
  kind?: "hint" | "explain" | "summary" | "feedback" | "question";
  summary?: Summary;
}

export interface TutorState {
  topic: Topic;
  lang: Lang;
  mode: Mode;
  level: Level;
  stepIdx: number;
  misses: number;
  streak: number;
  understood: string[];
  done: boolean;
  simplified?: boolean; // the easier version of the current question is on screen
}

export type Verdict = "correct" | "wrong" | "unclear" | "dontKnow" | "wantsExplain";

const LEVELS: Level[] = ["beginner", "intermediate", "advanced"];
const RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };

export function classify(text: string, step: Step, extra: string[] = []): Verdict {
  const a = text.trim().toLowerCase();
  if (!/[a-z0-9\u0B80-\u0BFF\u0900-\u097F]/i.test(a)) return "unclear";
  if (/(just )?(explain|tell me the answer|direct answer|solli kudu|batao|விளக்கு)/.test(a)) return "wantsExplain";
  if (/(don'?t know|dont know|no idea|idk|not sure|theriyala|pata nahi|தெரியவில்லை|confused)/.test(a)) return "dontKnow";
  const accept = [...step.accept, ...extra];
  if (accept.includes("*")) return a.length >= 2 ? "correct" : "unclear";
  if (accept.some((k) => a.includes(k.toLowerCase()))) return "correct";
  if (a.length < 2) return "unclear";
  return "wrong";
}

// Only steps at or below the student's current level are asked, easiest first.
function activeSteps(s: TutorState): Step[] {
  return s.topic.steps.filter((st) => RANK[st.min ?? "beginner"] <= RANK[s.level]);
}

function currentStep(s: TutorState): Step | undefined {
  return activeSteps(s)[s.stepIdx];
}

// New technical words are explained in plain language for beginner and intermediate students.
function wordNote(s: TutorState, st: Step | undefined): string {
  return st?.term && s.level !== "advanced" ? `\n\n🔎 ${t(s.lang, "word")} ${st.term}` : "";
}

function ask(s: TutorState, lead?: string): Msg {
  const st = currentStep(s);
  return { role: "ai", kind: "question", text: `${lead ? lead + " " : ""}${st?.q ?? ""}` };
}

export function buildSummary(s: TutorState): Summary {
  return {
    topic: s.topic.title,
    concept: s.topic.concept,
    points: s.topic.points,
    understood: s.understood.length ? s.understood : ["You explored the topic step by step."],
    practice: s.topic.practice,
  };
}

function finish(s: TutorState): { state: TutorState; messages: Msg[] } {
  const state = { ...s, done: true };
  return { state, messages: [{ role: "ai", kind: "summary", text: t(s.lang, "summary"), summary: buildSummary(state) }] };
}

export function startSession(opts: { question: string; level: Level; lang: Lang; mode: Mode }) {
  const topic = findTopic(opts.question) ?? genericTopic(opts.question);
  const state: TutorState = { topic, lang: opts.lang, mode: opts.mode, level: opts.level, stepIdx: 0, misses: 0, streak: 0, understood: [], done: false };
  const messages: Msg[] = [];
  const first = currentStep(state);
  if (opts.mode === "explain" || opts.mode === "revision") {
    messages.push({ role: "ai", kind: "explain", text: `${opts.mode === "revision" ? "Quick recap — " : ""}${topic.concept}\n\n• ${topic.points.join("\n• ")}` });
    messages.push(ask(state, opts.mode === "revision" ? "Let's check your memory:" : "Let's check it together:"));
  } else if (opts.mode === "practice") {
    messages.push(ask(state, t(opts.lang, "practiceTry")));
  } else if (opts.mode === "hint") {
    messages.push(ask(state, t(opts.lang, "start")));
    if (first) messages.push({ role: "ai", kind: "hint", text: `${t(opts.lang, "hint")} ${first.hint}` });
  } else {
    messages.push(ask(state, t(opts.lang, "start")));
  }
  return { state, messages };
}

function advance(s: TutorState, msgs: Msg[], understood: string | null) {
  const next: TutorState = { ...s, stepIdx: s.stepIdx + 1, misses: 0, simplified: false, understood: understood ? [...s.understood, understood] : s.understood };
  if (!currentStep(next)) {
    const f = finish(next);
    return { state: f.state, messages: [...msgs, ...f.messages] };
  }
  return { state: next, messages: [...msgs, ask(next, t(s.lang, "next"))] };
}

function simpler(s: TutorState, st: Step, lead: string): { state: TutorState; messages: Msg[] } {
  return {
    state: { ...s, simplified: true },
    messages: [{ role: "ai", kind: "question", text: `${lead}\n${t(s.lang, "simpler")} ${st.simple?.q ?? st.q}` }],
  };
}

export function respond(s: TutorState, text: string): { state: TutorState; messages: Msg[] } {
  const st = currentStep(s);
  if (s.done || !st) return finish(s);
  const v = classify(text, st, s.simplified ? st.simple?.accept : undefined);
  if (v === "unclear") return { state: s, messages: [{ role: "ai", kind: "feedback", text: t(s.lang, "unclear") }] };
  if (v === "wantsExplain") return explainNow(s);
  if (v === "correct") {
    const firstTry = s.misses === 0;
    let level = s.level;
    let streak = firstTry ? s.streak + 1 : 0;
    const msgs: Msg[] = [{ role: "ai", kind: "feedback", text: `${t(s.lang, firstTry ? "correct" : "great")} ${st.praise}${wordNote(s, st)}` }];
    // Adaptive: two first-try answers in a row moves the student up ONE level, never more.
    if (streak >= 2 && level !== "advanced") {
      level = LEVELS[LEVELS.indexOf(level) + 1] ?? level;
      streak = 0;
      msgs.push({ role: "ai", kind: "feedback", text: t(s.lang, "levelUp") });
    }
    return advance({ ...s, level, streak }, msgs, st.praise);
  }
  // Wrong or "I don't know": small hint → easier question → plain explanation.
  const misses = s.misses + 1;
  const base: TutorState = { ...s, misses, streak: 0 };
  const lead = t(s.lang, v === "dontKnow" ? "dontKnow" : "wrong");
  if (s.level === "advanced" && misses === 1) {
    return { state: base, messages: [{ role: "ai", kind: "feedback", text: `${t(s.lang, "partly")} Think about it once more — what is the main idea?` }] };
  }
  const hintTurn = s.level === "advanced" ? 2 : 1;
  if (misses === hintTurn) return { state: base, messages: [{ role: "ai", kind: "hint", text: `${lead}\n${t(s.lang, "hint")} ${st.hint}` }] };
  if (st.simple && !s.simplified) return simpler(base, st, lead);
  return explainNow(base, lead);
}

export function requestHint(s: TutorState): { state: TutorState; messages: Msg[] } {
  const st = currentStep(s);
  if (s.done || !st) return { state: s, messages: [{ role: "ai", text: "This session is complete. Start a new one to keep learning!" }] };
  // A second hint request makes the question itself easier.
  if (s.misses >= 1 && st.simple && !s.simplified) return simpler({ ...s, misses: s.misses + 1 }, st, t(s.lang, "dontKnow"));
  return { state: { ...s, misses: s.misses + 1 }, messages: [{ role: "ai", kind: "hint", text: `${t(s.lang, "hint")} ${st.hint}` }] };
}

export function explainNow(s: TutorState, lead?: string): { state: TutorState; messages: Msg[] } {
  const st = currentStep(s);
  if (s.done || !st) return { state: s, messages: [{ role: "ai", kind: "explain", text: s.topic.concept }] };
  // Struggling: step the level down so the following questions get easier.
  const level = LEVELS[Math.max(0, LEVELS.indexOf(s.level) - 1)] ?? s.level;
  const msgs: Msg[] = [{ role: "ai", kind: "explain", text: `${lead ? lead + "\n" : ""}${t(s.lang, "explainIntro")} ${st.explain}${wordNote(s, st)}` }];
  return advance({ ...s, level: s.mode === "explain" ? s.level : level, streak: 0 }, msgs, null);
}

export function endSession(s: TutorState) {
  return finish(s);
}
