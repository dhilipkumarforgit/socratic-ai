// Client-side media utilities: image compression, audio file encoding & speech synthesis (Read Aloud).
import { Capacitor } from "@capacitor/core";
import { TextToSpeech, QueueStrategy } from "@capacitor-community/text-to-speech";
import type { MediaAttachment } from "./api";
import { speechLocale } from "./i18n";
import type { Lang } from "./store";

export interface PreparedMedia {
  attachment: MediaAttachment;
  previewUrl?: string;
  label: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(blob);
  });
}

export async function prepareImageFile(file: File): Promise<PreparedMedia> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (JPG, PNG, or WebP).");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load this image."));
      el.src = objectUrl;
    });
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");
    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    return {
      attachment: {
        kind: "image",
        mime_type: "image/jpeg",
        data_base64: base64,
        filename: file.name || "photo.jpg",
      },
      previewUrl: dataUrl,
      label: file.name || "Image attached",
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareAudioFile(file: File): Promise<PreparedMedia> {
  if (!file.type.startsWith("audio/") && !/\.(mp3|wav|m4a|ogg|webm|aac)$/i.test(file.name)) {
    throw new Error("Please choose an audio file (MP3, WAV, M4A, OGG, or WebM).");
  }
  if (file.size > 4.5 * 1024 * 1024) {
    throw new Error("Voice file is too large. Please keep audio under 4.5 MB.");
  }
  const base64 = await blobToBase64(file);
  const mime = file.type && file.type.startsWith("audio/") ? file.type : "audio/webm";
  return {
    attachment: {
      kind: "audio",
      mime_type: mime,
      data_base64: base64,
      filename: file.name || "voice-message.webm",
    },
    label: file.name || "Voice message",
  };
}

export async function prepareAudioBlob(blob: Blob, seconds: number): Promise<PreparedMedia> {
  if (blob.size > 4.5 * 1024 * 1024) {
    throw new Error("Recording is too long. Please keep voice messages under ~2 minutes.");
  }
  const base64 = await blobToBase64(blob);
  const cleanMime = (blob.type || "audio/webm").split(";")[0] || "audio/webm";
  const ext = cleanMime.includes("mp4") ? "m4a" : cleanMime.includes("ogg") ? "ogg" : "webm";
  return {
    attachment: {
      kind: "audio",
      mime_type: cleanMime,
      data_base64: base64,
      filename: `voice-${seconds}s.${ext}`,
    },
    label: `Voice note (${seconds}s)`,
  };
}

export const DOCUMENT_ACCEPT =
  ".pdf,.docx,.pptx,.txt,.md,.csv,.json,.py,.c,.cpp,.h,.java,.js,.jsx,.ts,.tsx,.html,.css,.sql,.xml,.yaml,.yml";

const DOC_MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  json: "application/json",
  py: "text/x-python",
  c: "text/x-c",
  cpp: "text/x-c++",
  h: "text/x-c",
  java: "text/x-java-source",
  js: "application/javascript",
  jsx: "text/javascript",
  ts: "text/typescript",
  tsx: "text/typescript",
  html: "text/html",
  css: "text/css",
  sql: "text/plain",
  xml: "application/xml",
  yaml: "text/yaml",
  yml: "text/yaml",
};

export async function prepareDocumentFile(file: File): Promise<PreparedMedia> {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  const allowed = ext in DOC_MIME_BY_EXT || file.type === "application/pdf" || file.type.startsWith("text/");
  if (!allowed) {
    throw new Error("Supported files: PDF, DOCX, PPTX, TXT, MD, CSV, JSON, and code files (.py, .c, .java, .js, etc.).");
  }
  if (file.size > 4.5 * 1024 * 1024) {
    throw new Error("File is too large. Please upload a document under 4.5 MB.");
  }
  const base64 = await blobToBase64(file);
  const mime =
    DOC_MIME_BY_EXT[ext] ||
    (file.type && file.type.length >= 3 ? file.type : "application/octet-stream");
  const sizeKb = Math.max(1, Math.round(file.size / 1024));
  const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
  return {
    attachment: {
      kind: "document",
      mime_type: mime,
      data_base64: base64,
      filename: file.name || `document.${ext || "txt"}`,
    },
    label: `${file.name || "Document"} (${sizeLabel})`,
  };
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[#*_~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

let speakToken = 0;

function isNativeTTS(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isSpeechSupported(): boolean {
  if (isNativeTTS()) return true;
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking(): void {
  speakToken += 1;
  if (isNativeTTS()) {
    void TextToSpeech.stop().catch(() => {
      /* ignore when idle */
    });
    return;
  }
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

export function speakText(
  text: string,
  lang: Lang,
  onEnd?: () => void,
  onError?: (message: string) => void,
): boolean {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return false;
  const targetLocale = speechLocale(lang);

  if (isNativeTTS()) {
    const token = ++speakToken;
    const runNative = async () => {
      try {
        await TextToSpeech.stop().catch(() => {});
        if (token !== speakToken) return;
        await TextToSpeech.speak({
          text: cleaned,
          lang: targetLocale,
          rate: 0.96,
          pitch: 1.0,
          volume: 1.0,
          queueStrategy: QueueStrategy.Flush,
        });
      } catch {
        if (token !== speakToken) return;
        if (targetLocale !== "en-IN") {
          try {
            await TextToSpeech.speak({
              text: cleaned,
              lang: "en-IN",
              rate: 0.96,
              pitch: 1.0,
              volume: 1.0,
              queueStrategy: QueueStrategy.Flush,
            });
            return;
          } catch {
            /* fall through to error handler */
          }
        }
        onError?.("Voice engine unavailable. Please check Google Speech Services in Android Settings.");
      } finally {
        if (token === speakToken) onEnd?.();
      }
    };
    void runNative();
    return true;
  }

  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    const token = ++speakToken;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = targetLocale;
    utter.rate = 0.96;
    utter.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const exact = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(targetLocale.slice(0, 2).toLowerCase()));
    if (exact || prefix) utter.voice = exact ?? prefix ?? null;

    const finish = () => {
      if (token === speakToken) onEnd?.();
    };
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
