// Branded Study Notes & Chat Transcript PDF generator supporting ALL 7 Indian languages
// (English, Tamil, Tanglish, Hindi, Malayalam, Kannada, Telugu) via html2canvas + jsPDF,
// with native Android Share/Save via @capacitor/filesystem + @capacitor/share.
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { ApiTutorMessage, Mode, TutorSummary } from "./api";

export interface PdfExportOptions {
  topic: string;
  subject?: string;
  mode?: Mode;
  studentName?: string;
  messages: ApiTutorMessage[];
  summary?: TutorSummary | undefined;
  score?: number | undefined;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatSimpleMarkdown(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, '<code style="background:#e0f2fe;color:#0369a1;padding:1px 4px;border-radius:4px;font-family:monospace;font-size:12px;">$1</code>')
    .replace(/\n/g, "<br/>");
}

function safeFilename(topic: string): string {
  const clean = topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `SocraticAI-${clean || "study-notes"}.pdf`;
}

function buildPrintHtml(opts: PdfExportOptions): string {
  const dateStr = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const modeLabel =
    opts.mode === "free"
      ? "Free Chat"
      : opts.mode
        ? opts.mode.charAt(0).toUpperCase() + opts.mode.slice(1)
        : "Learn";

  const summaryBlock = opts.summary
    ? `
      <div style="margin:18px 0;padding:18px 20px;border-radius:14px;background:#f0f9ff;border:1.5px solid #38bdf8;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:12px;">
          <div style="font-size:15px;font-weight:700;color:#0c4a6e;">🏆 Mastery Summary</div>
          <div style="background:#0284c7;color:#ffffff;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;">
            ${opts.summary.score}% · ${escapeHtml(opts.summary.mastery_label)}
          </div>
        </div>
        <p style="margin:0 0 10px 0;font-size:13px;color:#0f172a;line-height:1.6;">
          <strong>Core Concept:</strong> ${escapeHtml(opts.summary.concept)}
        </p>
        ${
          opts.summary.points.length
            ? `<div style="margin-bottom:10px;">
                <div style="font-size:12px;font-weight:700;color:#0369a1;margin-bottom:4px;">KEY TAKEAWAYS</div>
                <ul style="margin:0;padding-left:18px;font-size:12.5px;color:#1e293b;line-height:1.6;">
                  ${opts.summary.points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}
                </ul>
              </div>`
            : ""
        }
        ${
          opts.summary.understood.length
            ? `<div style="margin-bottom:10px;">
                <div style="font-size:12px;font-weight:700;color:#0f766e;margin-bottom:4px;">WHAT YOU MASTERED</div>
                <ul style="margin:0;padding-left:18px;font-size:12.5px;color:#115e59;line-height:1.6;">
                  ${opts.summary.understood.map((u) => `<li>${escapeHtml(u)}</li>`).join("")}
                </ul>
              </div>`
            : ""
        }
        ${
          opts.summary.weak_areas.length
            ? `<div style="margin-bottom:10px;">
                <div style="font-size:12px;font-weight:700;color:#b45309;margin-bottom:4px;">REVISE NEXT</div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  ${opts.summary.weak_areas
                    .map((w) => `<span style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:600;">${escapeHtml(w)}</span>`)
                    .join("")}
                </div>
              </div>`
            : ""
        }
        <div style="margin-top:8px;padding:10px 12px;border-radius:10px;background:#ffffff;border:1px solid #bae6fd;font-size:12.5px;color:#0f172a;">
          <strong>Practice Challenge:</strong> ${escapeHtml(opts.summary.practice)}
        </div>
      </div>
    `
    : "";

  const chatHtml = opts.messages
    .map((m) => {
      const isStudent = m.role === "student";
      const label = isStudent
        ? escapeHtml(opts.studentName || "Student")
        : m.kind === "hint"
          ? `Socra · Progressive Hint${m.hintLevel ? ` (${m.hintLevel}/3)` : ""}`
          : m.kind === "explain"
            ? "Socra · Simple Explanation"
            : m.kind === "check"
              ? "Socra · Understanding Check"
              : m.kind === "summary"
                ? "Socra · Mastery Summary"
                : "Socra AI";
      return `
        <div style="margin-bottom:12px;padding:12px 14px;border-radius:12px;border:1px solid ${isStudent ? "#bfdbfe" : "#e2e8f0"};background:${isStudent ? "#eff6ff" : "#f8fafc"};page-break-inside:avoid;">
          <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${isStudent ? "#1d4ed8" : "#0284c7"};margin-bottom:5px;">
            ${label}
          </div>
          <div style="font-size:13px;color:#0f172a;line-height:1.65;">
            ${m.mediaLabel ? `<div style="font-size:11px;color:#475569;margin-bottom:4px;">📎 ${escapeHtml(m.mediaLabel)}</div>` : ""}
            ${formatSimpleMarkdown(m.text)}
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <div style="width:740px;padding:34px 38px;background:#ffffff;color:#0f172a;font-family:'Inter','Noto Sans','Noto Sans Tamil','Noto Sans Devanagari','Noto Sans Malayalam','Noto Sans Kannada','Noto Sans Telugu',system-ui,-apple-system,sans-serif;box-sizing:border-box;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2.5px solid #0284c7;padding-bottom:14px;margin-bottom:18px;">
        <div>
          <div style="font-size:10px;font-weight:700;letter-spacing:0.22em;color:#0284c7;text-transform:uppercase;">Socratic AI · Study Notes</div>
          <div style="font-size:22px;font-weight:800;color:#0f172a;margin-top:4px;">${escapeHtml(opts.topic || "Study Session")}</div>
          <div style="font-size:12px;color:#475569;margin-top:4px;">
            ${opts.subject ? `<strong>Subject:</strong> ${escapeHtml(opts.subject)} · ` : ""}
            <strong>Mode:</strong> ${escapeHtml(modeLabel)} · <strong>Date:</strong> ${escapeHtml(dateStr)}
          </div>
        </div>
        ${
          typeof opts.score === "number" && opts.score > 0
            ? `<div style="text-align:center;background:#0f172a;color:#38bdf8;padding:8px 14px;border-radius:12px;">
                <div style="font-size:20px;font-weight:800;line-height:1;">${opts.score}%</div>
                <div style="font-size:9px;letter-spacing:0.12em;text-transform:uppercase;color:#93c5fd;margin-top:3px;">Mastery</div>
              </div>`
            : ""
        }
      </div>
      ${summaryBlock}
      <div style="font-size:11px;font-weight:700;letter-spacing:0.16em;color:#475569;text-transform:uppercase;margin:16px 0 10px 0;">
        Conversation &amp; Guided Notes
      </div>
      ${chatHtml}
      <div style="margin-top:22px;padding-top:12px;border-top:1px solid #cbd5e1;display:flex;justify-content:space-between;font-size:10.5px;color:#64748b;">
        <span>Think Better. Learn Smarter. — Socratic AI</span>
        <span>Created by Dhilip Kumar, the average college student</span>
      </div>
    </div>
  `;
}

export async function exportStudyNotesPdf(opts: PdfExportOptions): Promise<string> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);

  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-10000px";
  container.style.top = "0";
  container.style.zIndex = "-1";
  container.style.background = "#ffffff";
  container.innerHTML = buildPrintHtml(opts);
  document.body.appendChild(container);

  try {
    const target = container.firstElementChild as HTMLElement | null;
    if (!target) throw new Error("Could not prepare PDF content.");
    // Wait briefly so web/system Indian fonts settle cleanly before rasterizing
    await new Promise((r) => setTimeout(r, 80));

    const canvas = await html2canvas(target, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
    });

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const marginX = 6;
    const imgW = pageW - marginX * 2;
    const imgH = (canvas.height * imgW) / canvas.width;

    let remainingH = imgH;
    let offsetY = 0;
    const imgData = canvas.toDataURL("image/jpeg", 0.92);

    while (remainingH > 0) {
      if (offsetY > 0) pdf.addPage();
      pdf.addImage(imgData, "JPEG", marginX, -offsetY, imgW, imgH, undefined, "FAST");
      remainingH -= pageH;
      offsetY += pageH;
    }

    const fileName = safeFilename(opts.topic);

    if (Capacitor.isNativePlatform()) {
      const dataUri = pdf.output("datauristring");
      const base64 = dataUri.slice(dataUri.indexOf(",") + 1);
      const saved = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Cache,
        recursive: true,
      });
      await Share.share({
        title: `Socratic AI — ${opts.topic}`,
        text: `My Socratic AI study notes on "${opts.topic}"`,
        url: saved.uri,
        dialogTitle: "Save or Share Study Notes PDF",
      });
      return fileName;
    }

    pdf.save(fileName);
    return fileName;
  } finally {
    container.remove();
  }
}
