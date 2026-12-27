// Typed API client for the Socratic AI v2.0 FastAPI backend.
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

export type Lang = "en" | "ta" | "tanglish" | "hi" | "ml" | "kn" | "te";
export type Level = "beginner" | "intermediate" | "advanced";
export type Mode = "learn" | "practice" | "hint" | "revision" | "explain" | "free";
export type Theme = "light" | "dark";
export type TutorAction = "answer" | "hint" | "explain" | "check_understanding" | "end";
export type MsgKind = "question" | "hint" | "explain" | "feedback" | "check" | "summary" | "chat";

export interface MediaAttachment {
  kind: "image" | "audio" | "document";
  mime_type: string;
  data_base64: string;
  filename?: string | undefined;
}

export interface DiagramNode {
  label: string;
  detail?: string;
}

export interface ConceptDiagramData {
  title: string;
  style: "flow" | "cycle" | "cards";
  nodes: DiagramNode[];
}

export interface TutorSummary {
  topic: string;
  subject: string;
  concept: string;
  points: string[];
  understood: string[];
  weak_areas: string[];
  practice: string;
  mastery_label: string;
  score: number;
  diagram?: ConceptDiagramData | null;
}

export interface ApiTutorMessage {
  role: "student" | "ai";
  text: string;
  kind?: MsgKind;
  hintLevel?: number;
  summary?: TutorSummary;
  diagram?: ConceptDiagramData | null;
  mediaKind?: "image" | "audio" | "document";
  mediaPreview?: string;
  mediaLabel?: string;
}

export interface TutorResponse {
  session_id: string;
  topic: string;
  subject: string;
  reply: string;
  kind: MsgKind;
  evaluation: "correct" | "partial" | "incorrect" | "unclear" | "neutral";
  hint_level: number;
  hints_used: number;
  misses: number;
  streak: number;
  step_idx: number;
  understanding_score: number;
  concepts_covered: string[];
  weak_concepts: string[];
  suggestions: string[];
  summary?: TutorSummary | null;
  diagram?: ConceptDiagramData | null;
  provider: string;
  model: string;
  done: boolean;
  credit_cost?: number;
  analysis_credits_remaining?: number | null;
  analysis_credits_limit?: number;
}

export interface CreditsResponse {
  chat_is_free: boolean;
  analysis_credits_used: number;
  analysis_credits_remaining: number;
  analysis_credits_limit: number;
  resets_at_utc: string;
}

export interface BackendHealth {
  status: string;
  app: string;
  version: string;
  active_provider: string;
  gemini_configured: boolean;
  groq_configured?: boolean;
  openai_configured: boolean;
  supabase_configured: boolean;
  auth_mode: string;
  rate_limit_per_minute?: number;
  rate_limit_per_day?: number;
  chat_is_free?: boolean;
  analysis_credits_per_day?: number;
  supported_languages?: string[];
}

export interface LocalUser {
  id: string;
  email: string;
  display_name: string;
  lang: Lang;
  level: Level;
  theme: Theme;
  auth_mode: string;
}

export const LOCAL_TOKEN_KEY = "socratic-local-token";

export function getApiBase(): string {
  const configured = (import.meta.env["VITE_API_URL"] as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return "/backend";
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LOCAL_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(LOCAL_TOKEN_KEY, token);
    else window.localStorage.removeItem(LOCAL_TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

async function resolveActiveToken(): Promise<string | null> {
  if (isSupabaseConfigured()) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) return data.session.access_token;
    } catch {
      /* fall through to local token */
    }
  }
  return getStoredToken();
}

async function apiFetch<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  const authToken = token !== undefined ? token : await resolveActiveToken();
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);

  const res = await fetch(`${getApiBase()}${path}`, { ...init, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { detail?: string; error?: string };
      detail = data.detail || data.error || detail;
    } catch {
      /* ignore non-json error */
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export function fetchHealth() {
  return apiFetch<BackendHealth>("/health", { method: "GET" }, null);
}

export function fetchCredits() {
  return apiFetch<CreditsResponse>("/api/credits", { method: "GET" });
}

export function localRegister(email: string, password: string, displayName: string) {
  return apiFetch<{ token: string; user: LocalUser; auth_mode: string }>(
    "/api/auth/register",
    { method: "POST", body: JSON.stringify({ email, password, display_name: displayName }) },
    null,
  );
}

export function localLogin(email: string, password: string) {
  return apiFetch<{ token: string; user: LocalUser; auth_mode: string }>(
    "/api/auth/login",
    { method: "POST", body: JSON.stringify({ email, password }) },
    null,
  );
}

export function localMe(token: string) {
  return apiFetch<LocalUser>("/api/auth/me", { method: "GET" }, token);
}

export function localLogout(token: string | null) {
  return apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" }, token);
}

export function startTutor(body: {
  question: string;
  mode: Mode;
  level: Level;
  language: Lang;
  session_id?: string;
  media?: MediaAttachment | undefined;
}) {
  return apiFetch<TutorResponse>("/api/tutor/start", { method: "POST", body: JSON.stringify(body) });
}

export function sendTutorMessage(body: {
  session_id?: string;
  question: string;
  topic: string;
  subject: string;
  mode: Mode;
  level: Level;
  language: Lang;
  user_message: string;
  action: TutorAction;
  history: { role: "student" | "ai"; text: string; kind?: MsgKind | undefined }[];
  hint_level: number;
  hints_used: number;
  misses: number;
  streak: number;
  step_idx: number;
  concepts_covered: string[];
  weak_concepts: string[];
  understanding_score: number;
  media?: MediaAttachment | undefined;
}) {
  return apiFetch<TutorResponse>("/api/tutor/message", { method: "POST", body: JSON.stringify(body) });
}

export function fetchLocalProfile() {
  return apiFetch<{
    lang: Lang;
    level: Level;
    theme: Theme;
    weak_concepts: string[];
    total_sessions: number;
    completed_sessions: number;
    hints_used: number;
    avg_understanding: number;
  }>("/api/profile");
}

export function updateLocalProfile(fields: Partial<{ lang: Lang; level: Level; theme: Theme; display_name: string }>) {
  return apiFetch("/api/profile", { method: "PUT", body: JSON.stringify(fields) });
}

export function fetchLocalSessions() {
  return apiFetch<{
    sessions: {
      id: string;
      topic: string;
      subject: string;
      question: string;
      mode: Mode;
      completed: boolean;
      hintsUsed: number;
      understandingScore: number;
      weakConcepts: string[];
      date: number;
    }[];
  }>("/api/sessions");
}

export function fetchLocalSession(id: string) {
  return apiFetch<{
    id: string;
    topic: string;
    subject: string;
    question: string;
    mode: Mode;
    completed: boolean;
    hintsUsed: number;
    understandingScore: number;
    weakConcepts: string[];
    messages: ApiTutorMessage[];
    tutorState: Record<string, unknown> | null;
    date: number;
  }>(`/api/sessions/${encodeURIComponent(id)}`);
}

export function upsertLocalSession(
  id: string,
  body: {
    topic: string;
    subject: string;
    question: string;
    mode: Mode;
    completed: boolean;
    hints_used: number;
    understanding_score: number;
    weak_concepts: string[];
    messages: ApiTutorMessage[];
    tutor_state: Record<string, unknown> | null;
  },
) {
  return apiFetch(`/api/sessions/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(body) });
}

export function deleteLocalSession(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function clearLocalSessions() {
  return apiFetch<{ ok: boolean }>("/api/sessions", { method: "DELETE" });
}

export function providerLabel(provider: string): string {
  if (provider === "gemini") return "Gemini AI";
  if (provider === "groq") return "Groq AI";
  if (provider === "openai") return "OpenAI";
  return "Socratic Engine";
}
