import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpenText,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  FileAudio,
  FileDown,
  FileText,
  Flame,
  Lightbulb,
  Mic,
  Paperclip,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { ConceptDiagram } from "@/components/ConceptDiagram";
import { RichText } from "@/components/RichText";
import { useAuth } from "@/integrations/auth/supabase-auth";
import {
  providerLabel,
  sendTutorMessage,
  startTutor,
  type ApiTutorMessage,
  type Lang,
  type Mode,
  type TutorAction,
  type TutorResponse,
} from "@/lib/api";
import {
  DOCUMENT_ACCEPT,
  prepareAudioBlob,
  prepareAudioFile,
  prepareDocumentFile,
  prepareImageFile,
  speakText,
  stopSpeaking,
  type PreparedMedia,
} from "@/lib/media";
import { MODES } from "@/lib/options";
import { exportStudyNotesPdf } from "@/lib/pdf";
import { consumePendingMedia } from "@/lib/pending-media";
import { pageHead } from "@/lib/seo";
import { getState, loadSession, saveSession, setCredits, setState, useAppState } from "@/lib/store";

const FREE_CHAT_WELCOME: Record<Lang, { text: string; chips: string[] }> = {
  en: {
    text: "Hey there! No textbooks, no quizzes — just good vibes and cheeky banter. What's on your mind today? 😄",
    chips: ["Hey! How's it going?", "Compliment me 😄", "Who created you?"],
  },
  ta: {
    text: "ஹேய்! இன்னைக்கு study stress இல்ல — சும்மா ஜாலியா பேசலாம்! என்ன விசேஷம்? 😄",
    chips: ["ஹாய், எப்படி இருக்க?", "ஒரு compliment சொல்லு 😄", "உன்ன யாரு உருவாக்கினா?"],
  },
  tanglish: {
    text: "Aiyo hey! Innaiku study stress illa — summa jolly-aa, konjam cheeky-aa pesalaam! Enna vibe? 😄",
    chips: ["Hey! Enna panra?", "Oru compliment kudu 😄", "Unna yaar create panna?"],
  },
  hi: {
    text: "अरे हाय! आज कोई पढ़ाई का तनाव नहीं — बस मज़ेदार बातें। बताओ क्या चल रहा है? 😄",
    chips: ["हाय, कैसे हो?", "थोड़ी तारीफ करो 😄", "तुम्हें किसने बनाया?"],
  },
  ml: {
    text: "ഹേയ്! ഇന്ന് പഠന സമ്മർദ്ദമില്ല — വെറുതെ ചിരിച്ച് സംസാരിക്കാം! എന്താണ് വിശേഷം? 😄",
    chips: ["ഹായ്, എന്തുണ്ട്?", "ഒരു compliment പറയൂ 😄", "നിന്നെ ആരാണ് ഉണ്ടാക്കിയത്?"],
  },
  kn: {
    text: "ಹೇಯ್! ಇಂದು ಓದುವ ಟೆನ್ಷನ್ ಇಲ್ಲ — ಸುಮ್ಮನೆ ಮಜಾವಾಗಿ ಮಾತಾಡೋಣ! ಏನು ವಿಷಯ? 😄",
    chips: ["ಹಾಯ್, ಹೇಗಿದ್ದೀಯಾ?", "ಒಂದು compliment ಕೊಡು 😄", "ನಿನ್ನನ್ನು ಯಾರು ಮಾಡಿದ್ದು?"],
  },
  te: {
    text: "హేయ్! ఈరోజు చదువు టెన్షన్ లేదు — సరదాగా మాట్లాడుకుందాం! ఏంటి విశేషాలు? 😄",
    chips: ["హాయ్, ఎలా ఉన్నావు?", "ఒక compliment ఇవ్వు 😄", "నిన్ను ఎవరు చేశారు?"],
  },
};

export const Route = createFileRoute("/chat")({
  validateSearch: z.object({
    q: z.string().optional(),
    mode: z.string().optional(),
    id: z.string().optional(),
    hasMedia: z.string().optional(),
    free: z.string().optional(),
  }),
  head: () => pageHead("Tutor chat", "Learn or free chat with Socra using text, voice, or images."),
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

function isValidMode(m?: string): m is Mode {
  return m === "free" || MODES.some((item) => item.id === m);
}

function Chat() {
  const { q, mode: rawMode, id, free } = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const appState = useAppState();
  const ready = appState.ready;

  const isFreeEntry = rawMode === "free" || free === "1";
  const [mode, setMode] = useState<Mode>(isValidMode(rawMode) ? rawMode : isFreeEntry ? "free" : "learn");
  const [tutor, setTutor] = useState<ChatState | null>(null);
  const [msgs, setMsgs] = useState<ApiTutorMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [media, setMedia] = useState<PreparedMedia | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [missing, setMissing] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecsRef = useRef(0);

  // Read Aloud (TTS) state
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const activeId = useRef("");
  const bottom = useRef<HTMLDivElement>(null);

  const syncTextareaHeight = (el?: HTMLTextAreaElement | null) => {
    const node = el ?? textareaRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 132)}px`;
  };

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
    return () => {
      stopSpeaking();
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  const maybeAutoSpeak = (text: string, idx: number) => {
    if (!getState().autoRead) return;
    setSpeakingIdx(idx);
    const ok = speakText(text, getState().lang, () => setSpeakingIdx(null));
    if (!ok) setSpeakingIdx(null);
  };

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
    const initialMedia = consumePendingMedia();
    if (!q && !initialMedia) {
      if (isFreeEntry || mode === "free") {
        activeId.current = "__free_draft__";
        const welcome = FREE_CHAT_WELCOME[getState().lang] ?? FREE_CHAT_WELCOME.en;
        setMode("free");
        setMsgs([{ role: "ai", text: welcome.text, kind: "chat" }]);
        setSuggestions(welcome.chips);
        setStatus(null);
        return;
      }
      void navigate({ to: "/learn", search: { mode } });
      return;
    }
    const newId = crypto.randomUUID();
    activeId.current = newId;
    const st = getState();
    const startQuestion =
      q ||
      (initialMedia?.attachment.kind === "image"
        ? "Analyze my photo doubt"
        : initialMedia?.attachment.kind === "document"
          ? `Read and explain my uploaded file (${initialMedia.attachment.filename || "document"})`
          : "Listen to my voice doubt");
    const firstMsg: ApiTutorMessage = {
      role: "student",
      text: startQuestion,
      ...(initialMedia
        ? {
            mediaKind: initialMedia.attachment.kind,
            mediaLabel: initialMedia.label,
            ...(initialMedia.previewUrl ? { mediaPreview: initialMedia.previewUrl } : {}),
          }
        : {}),
    };
    setMsgs([firstMsg]);
    setStatus(
      initialMedia?.attachment.kind === "image"
        ? "Analyzing your photo…"
        : initialMedia?.attachment.kind === "document"
          ? "Reading your document…"
          : initialMedia?.attachment.kind === "audio"
            ? "Listening to your voice…"
            : "Thinking like a tutor…",
    );
    setErrorMsg("");

    void startTutor({
      question: startQuestion,
      mode,
      level: st.level,
      language: st.lang,
      session_id: newId,
      ...(initialMedia ? { media: initialMedia.attachment } : {}),
    })
      .then((res) => {
        setCredits(res.analysis_credits_remaining, res.analysis_credits_limit);
        const nextState = toChatState(res, startQuestion, mode);
        const aiMsg: ApiTutorMessage = {
          role: "ai",
          text: res.reply,
          kind: res.kind,
          hintLevel: res.hint_level,
          ...(res.summary ? { summary: res.summary } : {}),
          ...(res.diagram ? { diagram: res.diagram } : {}),
        };
        const nextMsgs: ApiTutorMessage[] = [firstMsg, aiMsg];
        setTutor(nextState);
        setMsgs(nextMsgs);
        setSuggestions(res.suggestions ?? []);
        maybeAutoSpeak(res.reply, 1);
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
  }, [ready, id, q, mode, isFreeEntry, navigate]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, status]);

  const onPickImage = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg("");
    try {
      setMedia(await prepareImageFile(file));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load image.");
    }
  };

  const onPickAudio = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg("");
    try {
      setMedia(await prepareAudioFile(file));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load audio.");
    }
  };

  const onPickDocument = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg("");
    try {
      setMedia(await prepareDocumentFile(file));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load document.");
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    setErrorMsg("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErrorMsg("Live mic recording is not supported on this browser. Try the Upload Voice button!");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const rec = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recordSecsRef.current = 0;
      setRecordSecs(0);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const secs = Math.max(1, recordSecsRef.current);
        void prepareAudioBlob(blob, secs)
          .then((prepared) => setMedia(prepared))
          .catch((err) => setErrorMsg(err instanceof Error ? err.message : "Recording failed."));
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      timerRef.current = setInterval(() => {
        recordSecsRef.current += 1;
        setRecordSecs(recordSecsRef.current);
      }, 1000);
    } catch {
      setErrorMsg("Microphone permission denied. Allow mic access or use Upload Voice.");
    }
  };

  const sendAction = (action: TutorAction, studentLabel?: string) => {
    if (status) return;
    if (!tutor && (mode !== "free" || action !== "answer")) return;
    const activeMedia = action === "answer" ? media : null;
    const text = (studentLabel ?? input).trim();
    if (action === "answer" && !text && !activeMedia) {
      setErrorMsg("Type your thought, record a voice note, or attach a photo.");
      return;
    }

    setErrorMsg("");
    const prevSuggestions = suggestions;
    const prevMsgs = msgs;
    const prevMedia = media;
    setSuggestions([]);

    const studentMsgText =
      action === "hint"
        ? "Can I get a hint?"
        : action === "explain"
          ? "Please explain this simply."
          : action === "check_understanding"
            ? "Check my understanding!"
            : text ||
              (activeMedia?.attachment.kind === "image"
                ? "Here is my photo doubt."
                : activeMedia?.attachment.kind === "document"
                  ? `Read and explain my file (${activeMedia.attachment.filename || "document"}).`
                  : "Here is my voice message.");

    // First message inside a draft Free Chat launches a live Gemini session (0 credits for text!)
    if (!tutor && mode === "free") {
      const newId = crypto.randomUUID();
      activeId.current = newId;
      const firstStudentMsg: ApiTutorMessage = {
        role: "student",
        text: studentMsgText,
        ...(activeMedia
          ? {
              mediaKind: activeMedia.attachment.kind,
              mediaLabel: activeMedia.label,
              ...(activeMedia.previewUrl ? { mediaPreview: activeMedia.previewUrl } : {}),
            }
          : {}),
      };
      const nextThread = [...msgs, firstStudentMsg];
      setMsgs(nextThread);
      setInput("");
      setMedia(null);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      setStatus(
        activeMedia?.attachment.kind === "image"
          ? "Checking your photo…"
          : activeMedia?.attachment.kind === "document"
            ? "Reading your document…"
            : activeMedia?.attachment.kind === "audio"
              ? "Listening to your voice…"
              : "Typing…",
      );
      const st = getState();
      void startTutor({
        question: studentMsgText,
        mode: "free",
        level: st.level,
        language: st.lang,
        session_id: newId,
        ...(activeMedia ? { media: activeMedia.attachment } : {}),
      })
        .then((res) => {
          setCredits(res.analysis_credits_remaining, res.analysis_credits_limit);
          const nextState = toChatState(res, studentMsgText, "free");
          const aiMsg: ApiTutorMessage = {
            role: "ai",
            text: res.reply,
            kind: "chat",
            ...(res.diagram ? { diagram: res.diagram } : {}),
          };
          const finalMsgs: ApiTutorMessage[] = [...nextThread, aiMsg];
          setTutor(nextState);
          setMsgs(finalMsgs);
          setSuggestions(res.suggestions ?? []);
          maybeAutoSpeak(res.reply, finalMsgs.length - 1);
          saveSession(
            {
              id: nextState.sessionId,
              topic: "Casual Chat",
              subject: "Free Chat",
              question: studentMsgText,
              mode: "free",
              completed: false,
              hintsUsed: 0,
              understandingScore: 0,
              weakConcepts: [],
            },
            finalMsgs,
            nextState as unknown as Record<string, unknown>,
          );
          void navigate({ to: "/chat", search: { id: newId }, replace: true });
        })
        .catch((err) => {
          activeId.current = "__free_draft__";
          setMsgs(prevMsgs);
          setSuggestions(prevSuggestions);
          setInput(text);
          setMedia(prevMedia);
          setErrorMsg(err instanceof Error ? err.message : "Could not reach Socratic AI backend.");
        })
        .finally(() => setStatus(null));
      return;
    }

    if (!tutor) return;
    const historyForApi = msgs.slice(-12).map((m) => ({ role: m.role, text: m.text, kind: m.kind }));

    const updatedMsgs: ApiTutorMessage[] =
      action === "end"
        ? msgs
        : [
            ...msgs,
            {
              role: "student",
              text: studentMsgText,
              ...(activeMedia
                ? {
                    mediaKind: activeMedia.attachment.kind,
                    mediaLabel: activeMedia.label,
                    ...(activeMedia.previewUrl ? { mediaPreview: activeMedia.previewUrl } : {}),
                  }
                : {}),
            },
          ];

    setMsgs(updatedMsgs);
    if (action === "answer") {
      setInput("");
      setMedia(null);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    }
    setStatus(
      activeMedia?.attachment.kind === "image"
        ? "Analyzing your photo…"
        : activeMedia?.attachment.kind === "document"
          ? "Reading your document…"
          : activeMedia?.attachment.kind === "audio"
            ? "Listening to your voice…"
            : action === "hint"
              ? "Preparing progressive hint…"
              : action === "explain"
                ? "Simplifying with a visual guide…"
                : action === "check_understanding"
                  ? "Running understanding analysis…"
                  : action === "end"
                    ? "Building mastery summary & diagram…"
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
      ...(activeMedia ? { media: activeMedia.attachment } : {}),
    })
      .then((res) => {
        setCredits(res.analysis_credits_remaining, res.analysis_credits_limit);
        const nextState = toChatState(res, tutor.question, tutor.mode);
        const aiMsg: ApiTutorMessage = {
          role: "ai",
          text: res.reply,
          kind: res.kind,
          hintLevel: res.hint_level,
          ...(res.summary ? { summary: res.summary } : {}),
          ...(res.diagram ? { diagram: res.diagram } : {}),
        };
        const finalMsgs: ApiTutorMessage[] = [...updatedMsgs, aiMsg];
        setTutor(nextState);
        setMsgs(finalMsgs);
        setSuggestions(res.suggestions ?? []);
        maybeAutoSpeak(res.reply, finalMsgs.length - 1);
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
        setMsgs(prevMsgs);
        setSuggestions(prevSuggestions);
        if (action === "answer") {
          setInput(text);
          setMedia(prevMedia);
        }
        setErrorMsg(err instanceof Error ? err.message : "Could not reach Socratic AI backend.");
      })
      .finally(() => setStatus(null));
  };

  const handleSpeak = (text: string, idx: number) => {
    if (speakingIdx === idx) {
      stopSpeaking();
      setSpeakingIdx(null);
      return;
    }
    setErrorMsg("");
    setSpeakingIdx(idx);
    const ok = speakText(
      text,
      getState().lang,
      () => setSpeakingIdx(null),
      (msg) => setErrorMsg(msg),
    );
    if (!ok) {
      setSpeakingIdx(null);
      setErrorMsg("Read Aloud is not supported on this device/browser.");
    }
  };

  const handleCopy = (text: string, idx: number) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    });
  };

  const handleExportPdf = async () => {
    if (pdfBusy || msgs.length === 0) return;
    setPdfBusy(true);
    const toastId = toast.loading("Creating colourful Visual Study Notes PDF…");
    try {
      const latestSummary = [...msgs].reverse().find((m) => m.summary)?.summary;
      const latestDiagram =
        latestSummary?.diagram ?? [...msgs].reverse().find((m) => m.diagram)?.diagram ?? undefined;
      const studentName =
        (typeof user?.user_metadata?.display_name === "string" && user.user_metadata.display_name.trim()) ||
        user?.displayName ||
        "Student";
      const fileName = await exportStudyNotesPdf({
        topic: tutor?.topic || q || (mode === "free" ? "Free Chat Notes" : "Study Session"),
        subject: tutor?.subject || (mode === "free" ? "Free Chat" : "General"),
        mode,
        studentName,
        messages: msgs,
        summary: latestSummary,
        diagram: latestDiagram,
        score: tutor?.understandingScore,
      });
      toast.success(`Visual PDF ready: ${fileName}`, { id: toastId });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not export PDF.", { id: toastId });
    } finally {
      setPdfBusy(false);
    }
  };

  const isFree = mode === "free";
  const busy = (!tutor && !isFree) || Boolean(status);
  const done = Boolean(tutor?.done);
  const nextHintLabel = tutor && tutor.hintLevel >= 2 ? "Hint 3/3" : `Hint (${Math.min((tutor?.hintLevel ?? 0) + 1, 3)}/3)`;
  const pill =
    "hud-pill flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium text-secondary-foreground transition hover:border-sky/60 disabled:opacity-50";

  return (
    <AppShell
      back
      title=""
      right={
        <div className="flex items-center gap-1.5">
          {msgs.length > 0 && (
            <button
              type="button"
              disabled={pdfBusy}
              aria-label="Export Study Notes PDF"
              onClick={() => void handleExportPdf()}
              className="grid size-8 place-items-center rounded-full border border-sky/35 bg-card text-cyan transition hover:border-sky disabled:opacity-50"
            >
              <FileDown className="size-4" />
            </button>
          )}
          <button
            type="button"
            aria-label={appState.autoRead ? "Disable auto read aloud" : "Enable auto read aloud"}
            onClick={() => {
              const next = !appState.autoRead;
              setState({ autoRead: next });
              if (!next) {
                stopSpeaking();
                setSpeakingIdx(null);
              }
            }}
            className={`grid size-8 place-items-center rounded-full border transition ${appState.autoRead ? "border-sky bg-primary/20 text-cyan" : "border-border bg-card text-muted-foreground"}`}
          >
            {appState.autoRead ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
          <button
            onClick={() => (tutor && !done && !isFree ? sendAction("end") : void navigate({ to: "/dashboard" }))}
            className="tech-card flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:border-sky/50"
          >
            <Square className="size-3" />
            {done || !tutor || isFree ? "Done" : "End"}
          </button>
        </div>
      }
      footer={
        missing ? null : (
          <div className="sticky bottom-0 border-t border-sky/15 bg-background/94 px-3.5 pb-4 pt-2.5 backdrop-blur">
            {!done && (
              <>
                {suggestions.length > 0 && !status && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {suggestions.map((sug) => (
                      <button
                        key={sug}
                        disabled={busy}
                        onClick={() => sendAction("answer", sug)}
                        className="rounded-full border border-sky/30 bg-card px-2.5 py-1 text-[11px] text-cyan transition hover:bg-primary/15"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}

                {!isFree && (
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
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
                      Check Me <span className="text-[10px] text-cyan">1⚡</span>
                    </button>
                  </div>
                )}

                {/* Pending Image / Document / Voice Attachment Preview */}
                {media && (
                  <div className="tech-card mb-2 flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      {media.previewUrl ? (
                        <img src={media.previewUrl} alt="Attachment preview" className="size-8 rounded-lg object-cover" />
                      ) : media.attachment.kind === "document" ? (
                        <FileText className="size-4 shrink-0 text-amber-300" />
                      ) : (
                        <FileAudio className="size-4 shrink-0 text-cyan" />
                      )}
                      <span className="truncate text-[11px] font-medium">
                        {media.label} <span className="text-cyan">· 1⚡</span>
                      </span>
                    </div>
                    <button type="button" onClick={() => setMedia(null)} aria-label="Remove attachment">
                      <X className="size-3.5 text-muted-foreground" />
                    </button>
                  </div>
                )}

                {/* Active Voice Recording Bar */}
                {recording && (
                  <div className="tech-card mb-2 flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 text-cyan">
                      <div className="flex h-4 items-center gap-0.5">
                        {[0, 1, 2, 3, 4].map((b) => (
                          <span
                            key={b}
                            className="waveform-bar h-3.5 w-1 rounded-full bg-cyan"
                            style={{ animationDelay: `${b * 100}ms` }}
                          />
                        ))}
                      </div>
                      <span className="font-semibold">Recording {recordSecs}s…</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleRecording()}
                      className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground"
                    >
                      Stop &amp; Attach
                    </button>
                  </div>
                )}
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
                  className="tech-card rounded-2xl py-3 text-sm font-semibold"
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
                className="composer-shell rounded-3xl px-3 pb-2 pt-2.5"
              >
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
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
                  className="hidden"
                  onChange={(e) => {
                    void onPickAudio(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <textarea
                  ref={textareaRef}
                  rows={1}
                  aria-label="Your message"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setErrorMsg("");
                    syncTextareaHeight(e.target);
                  }}
                  onKeyDown={(e) => {
                    const isDesktop =
                      typeof window !== "undefined" &&
                      window.matchMedia?.("(pointer: fine)").matches;
                    if (isDesktop && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      sendAction("answer");
                    }
                  }}
                  placeholder={isFree ? "Say anything, tease, or chat freely…" : "Ask about text, photo, PDF/DOCX/code…"}
                  className="max-h-[132px] min-h-[26px] w-full resize-none overflow-y-auto bg-transparent px-1 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground outline-hidden"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => docInputRef.current?.click()}
                      aria-label="Upload PDF, DOCX, PPTX, TXT or code file"
                      title="Upload PDF, DOCX, PPTX, TXT or code"
                      className="tech-card grid size-8.5 place-items-center rounded-full text-amber-300 transition hover:border-amber-300/70 disabled:opacity-50"
                    >
                      <Paperclip className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => imageInputRef.current?.click()}
                      aria-label="Upload image doubt"
                      className="tech-card grid size-8.5 place-items-center rounded-full text-cyan transition hover:border-sky disabled:opacity-50"
                    >
                      <Camera className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => audioInputRef.current?.click()}
                      aria-label="Upload voice file"
                      className="tech-card grid size-8.5 place-items-center rounded-full text-cyan transition hover:border-sky disabled:opacity-50"
                    >
                      <FileAudio className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleRecording()}
                      aria-label={recording ? "Stop recording" : "Record voice message"}
                      className={`grid size-8.5 place-items-center rounded-full border transition disabled:opacity-50 ${recording ? "glow border-sky bg-primary text-primary-foreground" : "tech-card text-cyan hover:border-sky"}`}
                    >
                      <Mic className="size-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {media ? "1⚡ File" : "∞ Free"}
                    </span>
                    <button
                      aria-label="Send"
                      disabled={busy}
                      className="glow grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
                    >
                      <Send className="size-4" />
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )
      }
    >
      {/* Futuristic HUD Header */}
      <div className={`-mt-2 mb-4 flex items-center justify-between gap-2 rounded-2xl px-3 py-2 ${isFree ? "free-chat-card" : "tech-card"}`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <Assistant size={34} live={Boolean(status)} />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold leading-tight">
              Socra{" "}
              <span className="font-normal text-cyan">
                · {tutor ? providerLabel(tutor.provider) : isFree ? "Free Chat Ready" : "Connecting…"}
              </span>
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              {isFree ? "Playful mode · ∞ Free text" : "∞ Free chat"} · <Zap className="inline size-2.5 text-cyan" />{" "}
              {appState.analysisCreditsRemaining ?? appState.analysisCreditsLimit}/{appState.analysisCreditsLimit}
            </p>
          </div>
        </div>
        {isFree ? (
          <span className="free-badge inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
            <Sparkles className="size-3" />
            Free Chat
          </span>
        ) : (
          tutor && (
            <div className="flex shrink-0 items-center gap-1.5">
              {tutor.streak > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-sky">
                  <Flame className="size-3" />
                  {tutor.streak}
                </span>
              )}
              <span className="hud-pill rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-cyan">
                {tutor.understandingScore}%
              </span>
            </div>
          )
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
            <Bubble
              key={i}
              m={m}
              isSpeaking={speakingIdx === i}
              isCopied={copiedIdx === i}
              pdfBusy={pdfBusy}
              onSpeak={() => handleSpeak(m.text, i)}
              onCopy={() => handleCopy(m.text, i)}
              onExportPdf={() => void handleExportPdf()}
            />
          ))}
          {status && (
            <div className="tech-card flex w-fit items-center gap-2 rounded-2xl rounded-tl-sm px-4 py-3 text-xs text-muted-foreground">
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

function Bubble({
  m,
  isSpeaking,
  isCopied,
  pdfBusy,
  onSpeak,
  onCopy,
  onExportPdf,
}: {
  m: ApiTutorMessage;
  isSpeaking: boolean;
  isCopied: boolean;
  pdfBusy: boolean;
  onSpeak: () => void;
  onCopy: () => void;
  onExportPdf: () => void;
}) {
  if (m.role === "student") {
    return (
      <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-sm bg-bubble-student px-4 py-2.5 text-sm text-primary-foreground animate-in fade-in slide-in-from-right-2">
        {m.mediaPreview && (
          <img src={m.mediaPreview} alt="Uploaded doubt" className="mb-2 max-h-48 w-full rounded-xl object-cover" />
        )}
        {m.mediaKind === "audio" && (
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium">
            <FileAudio className="size-3.5" />
            {m.mediaLabel || "Voice message"}
          </div>
        )}
        {m.mediaKind === "document" && (
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium">
            <FileText className="size-3.5 text-amber-200" />
            {m.mediaLabel || "Document attached"}
          </div>
        )}
        {m.mediaKind === "image" && !m.mediaPreview && (
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium">
            <Camera className="size-3.5" />
            {m.mediaLabel || "Image attached"}
          </div>
        )}
        <p className="whitespace-pre-line">{m.text}</p>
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
  const activeDiagram = m.diagram ?? m.summary?.diagram ?? null;

  return (
    <div className="flex items-start gap-2 animate-in fade-in slide-in-from-left-2 duration-300">
      <div className="mt-0.5 shrink-0">
        <Assistant size={28} live={false} />
      </div>
      <div className="holo-card w-fit max-w-[87%] rounded-2xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed">
        {tag && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-cyan">{tag}</p>}
        <RichText text={m.text} />

        {activeDiagram && !m.summary && <ConceptDiagram diagram={activeDiagram} />}

        {m.summary && (
          <div className="animate-pop-in mt-3 space-y-2.5 rounded-2xl border border-sky/40 bg-[#040c20]/90 p-3.5 text-xs shadow-[0_0_24px_rgba(34,211,238,0.18)]">
            <div className="flex flex-col items-center gap-1 pb-2 text-center">
              <span className="animate-float-slow grid size-11 place-items-center rounded-2xl border border-amber-300/45 bg-amber-400/15 text-xl shadow-[0_0_18px_rgba(251,191,36,0.3)]">
                🏆
              </span>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">Achievement Unlocked!</p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-foreground">{m.summary.topic}</span>
              <span className="rounded-full bg-primary/20 px-2.5 py-0.5 font-semibold text-cyan">
                {m.summary.score}% · {m.summary.mastery_label}
              </span>
            </div>
            {activeDiagram && <ConceptDiagram diagram={activeDiagram} />}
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
          <button
            type="button"
            disabled={pdfBusy}
            onClick={onExportPdf}
            className="glow flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-sky py-2.5 text-xs font-bold text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
          >
            <FileDown className="size-4" />
            {pdfBusy ? "Generating Visual PDF…" : "Download / Share Visual Study PDF"}
          </button>
        </div>
      )}

      {/* Read Aloud & Copy micro-controls */}
      <div className="mt-2.5 flex items-center gap-2 border-t border-border/60 pt-2">
        <button
          type="button"
          onClick={onSpeak}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${isSpeaking ? "bg-primary/25 text-cyan" : "text-muted-foreground hover:text-cyan"}`}
        >
          <Volume2 className="size-3.5" />
          {isSpeaking ? "Stop" : "Read Aloud"}
        </button>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition hover:text-cyan"
        >
          {isCopied ? <Check className="size-3.5 text-sky" /> : <Copy className="size-3.5" />}
          {isCopied ? "Copied" : "Copy"}
        </button>
        </div>
      </div>
    </div>
  );
}
