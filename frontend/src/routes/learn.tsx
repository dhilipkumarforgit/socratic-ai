import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, FileAudio, FileText, Infinity as InfinityIcon, X, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { LANGS } from "@/lib/i18n";
import { DOCUMENT_ACCEPT, prepareAudioFile, prepareDocumentFile, prepareImageFile, type PreparedMedia } from "@/lib/media";
import { LEVELS, MODES, SUGGESTIONS } from "@/lib/options";
import { setPendingMedia } from "@/lib/pending-media";
import { pageHead } from "@/lib/seo";
import { getState, setState, useAppState, type Lang, type Level, type Mode } from "@/lib/store";
import { detectSubject } from "@/lib/topics";

export const Route = createFileRoute("/learn")({
  validateSearch: z.object({ mode: z.string().optional(), attach: z.string().optional() }),
  head: () => pageHead("Start Learning", "Ask any question by text, voice, photo, or document."),
  component: Learn,
});

function Learn() {
  const { mode: rawMode, attach } = Route.useSearch();
  const initialMode: Mode = MODES.some((m) => m.id === rawMode) ? (rawMode as Mode) : "learn";
  const [mode, setMode] = useState<Mode>(initialMode);
  const s = useAppState();
  const navigate = useNavigate();
  const [question, setQuestion] = useState("");
  const [media, setMedia] = useState<PreparedMedia | null>(null);
  const [error, setError] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const modeInfo = MODES.find((m) => m.id === mode);
  const past = [...new Set([...s.weakConcepts, ...s.sessions.map((x) => x.topic)])].slice(0, 6);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (mode === "revision" && !question) setQuestion(getState().weakConcepts[0] ?? getState().sessions[0]?.topic ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (attach === "image") imageInputRef.current?.focus();
    if (attach === "audio") audioInputRef.current?.focus();
    if (attach === "document") docInputRef.current?.focus();
  }, [attach]);

  const onPickImage = async (file?: File | null) => {
    if (!file) return;
    setError("");
    try {
      setMedia(await prepareImageFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load image.");
    }
  };

  const onPickAudio = async (file?: File | null) => {
    if (!file) return;
    setError("");
    try {
      setMedia(await prepareAudioFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load audio.");
    }
  };

  const onPickDocument = async (file?: File | null) => {
    if (!file) return;
    setError("");
    try {
      setMedia(await prepareDocumentFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load document.");
    }
  };

  const start = () => {
    if (!question.trim() && !media) {
      setError("Enter a question, or attach a photo, PDF/DOCX/code file, or voice note.");
      return;
    }
    setPendingMedia(media);
    void navigate({
      to: "/chat",
      search: {
        q:
          question.trim() ||
          (media?.attachment.kind === "image"
            ? "Analyze my photo doubt"
            : media?.attachment.kind === "document"
              ? `Read and explain my file (${media.attachment.filename || "document"})`
              : "Listen to my voice doubt"),
        mode,
        ...(media ? { hasMedia: "1" } : {}),
      },
    });
  };

  const sel = "w-full rounded-xl border border-input bg-card px-3 py-3 text-sm outline-hidden focus:border-sky";

  return (
    <AppShell back title={modeInfo?.label === "Learn" ? "Ask Socra" : `${modeInfo?.label} Mode`}>
      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
        <span className="hud-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sky">
          {media ? (
            <>
              <Zap className="size-3.5 text-cyan" />
              Uses 1 Analysis credit
            </>
          ) : (
            <>
              <InfinityIcon className="size-3.5" />
              Free Text Chat
            </>
          )}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {s.analysisCreditsRemaining ?? s.analysisCreditsLimit}/{s.analysisCreditsLimit} credits left
        </span>
      </div>

      {/* Quick 5-mode switcher */}
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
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

      <p className="mb-3 text-xs text-muted-foreground">{modeInfo?.desc}</p>
      <textarea
        value={question}
        onChange={(e) => {
          setQuestion(e.target.value);
          setError("");
        }}
        placeholder="Type your doubt — or upload a PDF/DOCX/code file, photo, or voice note below…"
        rows={4}
        className="w-full resize-none rounded-2xl border border-input bg-card p-4 text-sm outline-hidden focus:border-sky focus:ring-3 focus:ring-sky/20"
        aria-label="Your question"
      />

      {/* File, Photo & Voice Attachment Bar */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => docInputRef.current?.click()}
          className="tech-card flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] font-semibold text-amber-300 transition hover:border-amber-300/60"
        >
          <FileText className="size-4" />
          Upload File
        </button>
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          className="tech-card flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] font-semibold text-cyan transition hover:border-sky/60"
        >
          <Camera className="size-4" />
          Photo Doubt
        </button>
        <button
          type="button"
          onClick={() => audioInputRef.current?.click()}
          className="tech-card flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] font-semibold text-cyan transition hover:border-sky/60"
        >
          <FileAudio className="size-4" />
          Voice Note
        </button>
        <input
          ref={docInputRef}
          type="file"
          accept={DOCUMENT_ACCEPT}
          className="hidden"
          onChange={(e) => {
            void onPickDocument(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void onPickImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
          className="hidden"
          onChange={(e) => {
            void onPickAudio(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {media && (
        <div className="tech-card mt-3 flex items-center justify-between gap-3 rounded-2xl p-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {media.previewUrl ? (
              <img src={media.previewUrl} alt="Attached doubt" className="size-12 rounded-xl object-cover border border-sky/30" />
            ) : media.attachment.kind === "document" ? (
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
                <FileText className="size-5" />
              </span>
            ) : (
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/20 text-cyan">
                <FileAudio className="size-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{media.label}</p>
              <p className="text-[11px] text-cyan">
                Ready for Gemini {media.attachment.kind === "image" ? "Vision" : media.attachment.kind === "document" ? "File Q&A" : "Audio"} · 1 credit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMedia(null)}
            aria-label="Remove attachment"
            className="grid size-8 shrink-0 place-items-center rounded-full border border-border hover:border-destructive"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(mode === "revision" && past.length ? past : SUGGESTIONS).map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuestion(q);
              setError("");
            }}
            className="hud-pill rounded-full px-3 py-1.5 text-xs font-medium text-secondary-foreground transition hover:border-sky/60"
          >
            {q}
          </button>
        ))}
      </div>

      <p className="tech-card mt-4 rounded-xl px-4 py-2.5 text-xs text-muted-foreground" aria-live="polite">
        {question.trim().length > 3 ? (
          <>
            Subject detected: <b className="text-cyan">{detectSubject(question)}</b> · All subjects open.
          </>
        ) : (
          "All 7 languages supported: English, Tamil, Tanglish, Hindi, Malayalam, Kannada & Telugu."
        )}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3">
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
                {l.label} ({l.native})
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </p>
      )}
      <button onClick={start} className="glow mt-5 w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition hover:brightness-110">
        Start {modeInfo?.label ?? "Learning"} →
      </button>
    </AppShell>
  );
}
