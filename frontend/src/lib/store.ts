// App state: supports independent Supabase Postgres + RLS when configured,
// and caches preferred language (including ml/kn/te) + autoRead locally so all 7 languages
// work immediately even before optional SQL migration #3 is applied.
import { useSyncExternalStore } from "react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  clearLocalSessions,
  deleteLocalSession,
  fetchCredits,
  fetchLocalProfile,
  fetchLocalSession,
  fetchLocalSessions,
  updateLocalProfile,
  upsertLocalSession,
  type ApiTutorMessage,
  type Lang,
  type Level,
  type Mode,
  type Theme,
} from "./api";

export type { Lang, Level, Mode, Theme };

export interface Session {
  id: string;
  topic: string;
  subject: string;
  question: string;
  mode: Mode;
  completed: boolean;
  hintsUsed?: number;
  understandingScore?: number;
  weakConcepts?: string[];
  date: number;
}

export interface AppState {
  userId: string | null;
  ready: boolean;
  error: string | null;
  lang: Lang;
  level: Level;
  theme: Theme;
  autoRead: boolean;
  analysisCreditsRemaining: number | null;
  analysisCreditsLimit: number;
  sessions: Session[];
  weakConcepts: string[];
  avgUnderstanding: number;
  totalHints: number;
}

const THEME_KEY = "socratic-theme";
const LANG_KEY = "socratic-lang";
const AUTOREAD_KEY = "socratic-autoread";
const PREFS = { lang: "en" as Lang, level: "beginner" as Level, theme: "dark" as Theme, autoRead: false };
const DEFAULTS: AppState = {
  userId: null,
  ready: false,
  error: null,
  ...PREFS,
  analysisCreditsRemaining: 10,
  analysisCreditsLimit: 10,
  sessions: [],
  weakConcepts: [],
  avgUnderstanding: 0,
  totalHints: 0,
};
const SAVE_ERROR = "We couldn't save your progress. Please check your connection.";

let state: AppState = DEFAULTS;
let loaded = false;
let initFor: string | null = null;
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

const oneOf = <T extends string>(v: unknown, all: readonly T[], fallback: T): T =>
  all.includes(v as T) ? (v as T) : fallback;
const LANG_IDS = ["en", "ta", "tanglish", "hi", "ml", "kn", "te"] as const;
const SUPABASE_LEGACY_LANGS = ["en", "ta", "tanglish", "hi"] as const;
const LEVEL_IDS = ["beginner", "intermediate", "advanced"] as const;
const MODE_IDS = ["learn", "practice", "hint", "revision", "explain", "free"] as const;
const THEME_IDS = ["light", "dark"] as const;

function computeAggregates(sessions: Session[]) {
  const weakCounts = new Map<string, number>();
  const scores: number[] = [];
  let totalHints = 0;
  for (const s of sessions) {
    totalHints += s.hintsUsed ?? 0;
    if ((s.understandingScore ?? 0) > 0) scores.push(s.understandingScore!);
    for (const wc of s.weakConcepts ?? []) {
      const k = wc.trim();
      if (k) weakCounts.set(k, (weakCounts.get(k) ?? 0) + 1);
    }
  }
  const weakConcepts = [...weakCounts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 8);
  const avgUnderstanding = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  return { weakConcepts, avgUnderstanding, totalHints };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    state = {
      ...state,
      theme: oneOf(window.localStorage.getItem(THEME_KEY), THEME_IDS, "dark"),
      lang: oneOf(window.localStorage.getItem(LANG_KEY), LANG_IDS, "en"),
      autoRead: window.localStorage.getItem(AUTOREAD_KEY) === "1",
    };
  } catch {
    /* storage unavailable */
  }
  applyTheme();
}

function applyTheme() {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", state.theme === "dark");
  try {
    window.localStorage.setItem(THEME_KEY, state.theme);
    window.localStorage.setItem(LANG_KEY, state.lang);
    window.localStorage.setItem(AUTOREAD_KEY, state.autoRead ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
}

function patch(p: Partial<AppState>) {
  load();
  state = { ...state, ...p };
  applyTheme();
  listeners.forEach((l) => l());
}

export function setCredits(remaining: number | null | undefined, limit?: number) {
  if (typeof remaining === "number") {
    patch({
      analysisCreditsRemaining: remaining,
      ...(typeof limit === "number" ? { analysisCreditsLimit: limit } : {}),
    });
  }
}

export async function refreshCredits() {
  try {
    const c = await fetchCredits();
    patch({
      analysisCreditsRemaining: c.analysis_credits_remaining,
      analysisCreditsLimit: c.analysis_credits_limit,
    });
  } catch {
    /* non-fatal */
  }
}

export async function initUser(userId: string, displayName: string | null) {
  if (initFor === userId) return;
  initFor = userId;
  patch({ userId, ready: false, error: null, sessions: [], weakConcepts: [], avgUnderstanding: 0, totalHints: 0 });

  if (!isSupabaseConfigured()) {
    try {
      const [p, s] = await Promise.all([fetchLocalProfile(), fetchLocalSessions()]);
      if (initFor !== userId) return;
      const sessions: Session[] = (s.sessions ?? []).map((r) => ({
        id: r.id,
        topic: r.topic,
        subject: r.subject,
        question: r.question,
        mode: oneOf(r.mode, MODE_IDS, "learn"),
        completed: r.completed,
        hintsUsed: r.hintsUsed ?? 0,
        understandingScore: r.understandingScore ?? 0,
        weakConcepts: Array.isArray(r.weakConcepts) ? r.weakConcepts : [],
        date: r.date,
      }));
      patch({
        lang: oneOf(p.lang, LANG_IDS, state.lang),
        level: oneOf(p.level, LEVEL_IDS, "beginner"),
        theme: oneOf(p.theme, THEME_IDS, "dark"),
        ready: true,
        sessions,
        ...computeAggregates(sessions),
      });
      void refreshCredits();
    } catch {
      if (initFor !== userId) return;
      initFor = null;
      patch({ ready: true, error: "Could not reach the Socratic AI backend. Please refresh." });
    }
    return;
  }

  const [p, s] = await Promise.all([
    supabase.from("profiles").select("lang, level, theme").eq("user_id", userId).maybeSingle(),
    supabase
      .from("learning_sessions")
      .select("id, topic, subject, question, mode, completed, hints_used, understanding_score, weak_concepts, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);
  if (initFor !== userId) return;
  if (p.error || s.error) {
    initFor = null;
    patch({ ready: true, error: "We couldn't load your saved learning. Please reload the page." });
    return;
  }
  const savedLocalLang =
    typeof window !== "undefined" ? window.localStorage.getItem(LANG_KEY) : null;
  const preferredLang: Lang =
    savedLocalLang && (LANG_IDS as readonly string[]).includes(savedLocalLang)
      ? (savedLocalLang as Lang)
      : p.data
        ? oneOf(p.data.lang, LANG_IDS, "en")
        : state.lang;

  const prefs = {
    lang: preferredLang,
    level: p.data ? oneOf(p.data.level, LEVEL_IDS, "beginner") : state.level,
    theme: p.data ? oneOf(p.data.theme, THEME_IDS, "dark") : state.theme,
  };
  if (!p.data) {
    const dbLang = (SUPABASE_LEGACY_LANGS as readonly string[]).includes(prefs.lang) ? prefs.lang : "en";
    await supabase.from("profiles").upsert({ user_id: userId, display_name: displayName, ...prefs, lang: dbLang }, { onConflict: "user_id" });
  }
  const sessions: Session[] = (s.data ?? []).map((r) => ({
    id: r.id,
    topic: r.topic,
    subject: r.subject,
    question: r.question,
    mode: r.subject === "Free Chat" ? "free" : oneOf(r.mode, MODE_IDS, "learn"),
    completed: r.completed,
    hintsUsed: Number(r.hints_used ?? 0),
    understandingScore: Number(r.understanding_score ?? 0),
    weakConcepts: Array.isArray(r.weak_concepts) ? (r.weak_concepts as string[]) : [],
    date: Date.parse(r.updated_at),
  }));
  patch({ ...prefs, ready: true, sessions, ...computeAggregates(sessions) });
  void refreshCredits();
}

export function signedOut() {
  initFor = null;
  patch({
    userId: null,
    ready: false,
    error: null,
    sessions: [],
    weakConcepts: [],
    avgUnderstanding: 0,
    totalHints: 0,
    level: PREFS.level,
  });
}

export function setState(p: Partial<Pick<AppState, "lang" | "level" | "theme" | "autoRead">>) {
  patch(p);
  const userId = state.userId;
  if (!userId) return;
  if (p.lang === undefined && p.level === undefined && p.theme === undefined) return;
  if (!isSupabaseConfigured()) {
    void updateLocalProfile({ lang: state.lang, level: state.level, theme: state.theme }).catch(() =>
      patch({ error: SAVE_ERROR }),
    );
    return;
  }
  // Gracefully attempt saving the chosen language to Supabase; if migration #3 isn't run yet
  // for ml/kn/te, keep it working seamlessly from local cache without surfacing an error banner.
  void supabase
    .from("profiles")
    .upsert(
      { user_id: userId, lang: state.lang, level: state.level, theme: state.theme, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    )
    .then(({ error }) => {
      if (!error) return patch({ error: null });
      if (error.message?.includes("profiles_lang_check")) {
        return patch({ error: null });
      }
      patch({ error: SAVE_ERROR });
    });
}

export function saveSession(
  s: Omit<Session, "date">,
  messages: ApiTutorMessage[],
  tutorState: Record<string, unknown>,
) {
  const userId = state.userId;
  if (!userId) return;
  const now = Date.now();
  const nextSessions = [{ ...s, date: now }, ...state.sessions.filter((x) => x.id !== s.id)];
  patch({ sessions: nextSessions, ...computeAggregates(nextSessions) });

  // Strip large inline base64 previews before persisting to DB so sessions stay super fast & light
  const compactMsgs = messages.map((m) => ({
    role: m.role,
    text: m.text,
    ...(m.kind ? { kind: m.kind } : {}),
    ...(m.hintLevel !== undefined ? { hintLevel: m.hintLevel } : {}),
    ...(m.summary ? { summary: m.summary } : {}),
    ...(m.diagram ? { diagram: m.diagram } : {}),
    ...(m.mediaKind ? { mediaKind: m.mediaKind } : {}),
    ...(m.mediaLabel ? { mediaLabel: m.mediaLabel } : {}),
  }));

  queue = queue.then(async () => {
    if (!isSupabaseConfigured()) {
      try {
        await upsertLocalSession(s.id, {
          topic: s.topic,
          subject: s.subject,
          question: s.question,
          mode: s.mode,
          completed: s.completed,
          hints_used: s.hintsUsed ?? 0,
          understanding_score: s.understandingScore ?? 0,
          weak_concepts: s.weakConcepts ?? [],
          messages: compactMsgs,
          tutor_state: tutorState,
        });
        patch({ error: null });
      } catch {
        patch({ error: SAVE_ERROR });
      }
      return;
    }
    const dbMode = s.mode === "free" ? "learn" : s.mode;
    const { error } = await supabase.from("learning_sessions").upsert({
      id: s.id,
      user_id: userId,
      topic: s.topic,
      subject: s.subject,
      question: s.question,
      mode: dbMode,
      completed: s.completed,
      hints_used: s.hintsUsed ?? 0,
      understanding_score: s.understandingScore ?? 0,
      weak_concepts: (s.weakConcepts ?? []) as NonNullable<Json>,
      messages: compactMsgs as unknown as NonNullable<Json>,
      tutor_state: tutorState as unknown as Json,
      updated_at: new Date(now).toISOString(),
    });
    patch({ error: error ? SAVE_ERROR : null });
  });
}

export async function loadSession(id: string) {
  if (!isSupabaseConfigured()) {
    try {
      const data = await fetchLocalSession(id);
      return {
        id: data.id,
        question: data.question,
        mode: oneOf(data.mode, MODE_IDS, "learn"),
        messages: data.messages,
        tutorState: data.tutorState,
      };
    } catch {
      return null;
    }
  }
  const { data, error } = await supabase
    .from("learning_sessions")
    .select("id, question, mode, messages, tutor_state")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const rawState = data.tutor_state as unknown as Record<string, unknown> | null;
  const resolvedMode: Mode = rawState?.["mode"] === "free" ? "free" : oneOf(data.mode, MODE_IDS, "learn");
  return {
    id: data.id,
    question: data.question,
    mode: resolvedMode,
    messages: data.messages as unknown as ApiTutorMessage[],
    tutorState: rawState,
  };
}

export async function removeSession(id: string): Promise<boolean> {
  const userId = state.userId;
  if (!userId) return false;
  await queue;
  if (!isSupabaseConfigured()) {
    try {
      await deleteLocalSession(id);
      const next = state.sessions.filter((x) => x.id !== id);
      patch({ sessions: next, ...computeAggregates(next) });
      return true;
    } catch {
      return false;
    }
  }
  const { error } = await supabase.from("learning_sessions").delete().eq("id", id).eq("user_id", userId);
  if (!error) {
    const next = state.sessions.filter((x) => x.id !== id);
    patch({ sessions: next, ...computeAggregates(next) });
  }
  return !error;
}

export async function clearHistory(): Promise<boolean> {
  const userId = state.userId;
  if (!userId) return false;
  await queue;
  if (!isSupabaseConfigured()) {
    try {
      await clearLocalSessions();
      patch({ sessions: [], weakConcepts: [], avgUnderstanding: 0, totalHints: 0 });
      return true;
    } catch {
      return false;
    }
  }
  const { error } = await supabase.from("learning_sessions").delete().eq("user_id", userId);
  if (!error) patch({ sessions: [], weakConcepts: [], avgUnderstanding: 0, totalHints: 0 });
  return !error;
}

export async function resetAll(): Promise<boolean> {
  const ok = await clearHistory();
  if (ok) setState({ ...PREFS });
  return ok;
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (cb) => {
      load();
      listeners.add(cb);
      queueMicrotask(cb);
      return () => listeners.delete(cb);
    },
    () => {
      load();
      return state;
    },
    () => DEFAULTS,
  );
}

export function getState(): AppState {
  load();
  return state;
}
