// Client-side media utilities: image compression, audio file encoding & speech synthesis (Read Aloud).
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

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[#*_~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}

export function speakText(text: string, lang: Lang, onEnd?: () => void): boolean {
  if (!isSpeechSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanTextForSpeech(text));
    const targetLocale = speechLocale(lang);
    utter.lang = targetLocale;
    utter.rate = 0.96;
    utter.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const exact = voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase());
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(targetLocale.slice(0, 2).toLowerCase()));
    if (exact || prefix) utter.voice = exact ?? prefix ?? null;

    if (onEnd) {
      utter.onend = onEnd;
      utter.onerror = onEnd;
    }
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
