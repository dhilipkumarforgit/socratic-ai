// Vibrant Visual Study Notes & Diagram PDF generator supporting ALL 7 Indian languages
// (English, Tamil, Tanglish, Hindi, Malayalam, Kannada, Telugu) via html2canvas + jsPDF,
// with embedded Concept Diagrams, uploaded student photos, SVG Mastery Ring, subject palettes,
// and native Android Share/Save via @capacitor/filesystem + @capacitor/share.
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { ApiTutorMessage, ConceptDiagramData, Mode, TutorSummary } from "./api";

export interface PdfExportOptions {
  topic: string;
  subject?: string;
  mode?: Mode;
  studentName?: string;
  messages: ApiTutorMessage[];
  summary?: TutorSummary | undefined;
  diagram?: ConceptDiagramData | undefined;
  score?: number | undefined;
}

interface SubjectTheme {
  headerGrad: string;
  accent: string;
  accentDark: string;
  softBg: string;
  softBorder: string;
  badgeBg: string;
}

const NODE_COLORS = [
  { bg: "#ecfeff", border: "#06b6d4", badge: "#0891b2", title: "#155e75", arrow: "#0891b2" },
  { bg: "#f5f3ff", border: "#8b5cf6", badge: "#7c3aed", title: "#5b21b6", arrow: "#7c3aed" },
  { bg: "#ecfdf5", border: "#10b981", badge: "#059669", title: "#065f46", arrow: "#059669" },
  { bg: "#fffbeb", border: "#f59e0b", badge: "#d97706", title: "#92400e", arrow: "#d97706" },
  { bg: "#fdf2f8", border: "#ec4899", badge: "#db2777", title: "#9d174d", arrow: "#db2777" },
  { bg: "#eff6ff", border: "#3b82f6", badge: "#2563eb", title: "#1e40af", arrow: "#2563eb" },
];

function getSubjectTheme(subject?: string, mode?: Mode): SubjectTheme {
  const s = (subject || "").toLowerCase();
  if (mode === "free" || s.includes("free chat")) {
    return {
      headerGrad: "linear-gradient(135deg,#4c1d95 0%,#be185d 55%,#ec4899 100%)",
      accent: "#ec4899",
      accentDark: "#9d174d",
      softBg: "#fdf2f8",
      softBorder: "#f9a8d4",
      badgeBg: "#fce7f3",
    };
  }
  if (s.includes("bio") || s.includes("plant") || s.includes("nature")) {
    return {
      headerGrad: "linear-gradient(135deg,#064e3b 0%,#059669 55%,#14b8a6 100%)",
      accent: "#10b981",
      accentDark: "#065f46",
      softBg: "#ecfdf5",
      softBorder: "#6ee7b7",
      badgeBg: "#d1fae5",
    };
  }
  if (s.includes("math") || s.includes("algebra") || s.includes("geom")) {
    return {
      headerGrad: "linear-gradient(135deg,#78350f 0%,#d97706 55%,#f59e0b 100%)",
      accent: "#f59e0b",
      accentDark: "#92400e",
      softBg: "#fffbeb",
      softBorder: "#fcd34d",
      badgeBg: "#fef3c7",
    };
  }
  if (s.includes("program") || s.includes("computer") || s.includes("ai")) {
    return {
      headerGrad: "linear-gradient(135deg,#1e1b4b 0%,#4f46e5 55%,#06b6d4 100%)",
      accent: "#6366f1",
      accentDark: "#3730a3",
      softBg: "#eef2ff",
      softBorder: "#a5b4fc",
      badgeBg: "#e0e7ff",
    };
  }
  if (s.includes("chem")) {
    return {
      headerGrad: "linear-gradient(135deg,#4a044e 0%,#a21caf 55%,#ec4899 100%)",
      accent: "#c026d3",
      accentDark: "#86198f",
      softBg: "#fdf4ff",
      softBorder: "#e879f9",
      badgeBg: "#fae8ff",
    };
  }
  return {
    headerGrad: "linear-gradient(135deg,#031029 0%,#0284c7 58%,#06b6d4 100%)",
    accent: "#0284c7",
    accentDark: "#0c4a6e",
    softBg: "#f0f9ff",
    softBorder: "#7dd3fc",
    badgeBg: "#e0f2fe",
  };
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
    .replace(
      /`([^`]+)`/g,
      '<code style="background:#e0f2fe;color:#0369a1;padding:1px 5px;border-radius:4px;font-family:monospace;font-size:11.5px;">$1</code>',
    )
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

function buildMasteryRingSvg(score: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = 27;
  const circ = 2 * Math.PI * r;
  const dash = (clamped / 100) * circ;
  const strokeColor = clamped >= 80 ? "#34d399" : clamped >= 55 ? "#38bdf8" : "#fbbf24";
  return `
    <div style="width:74px;height:74px;position:relative;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
      <svg width="74" height="74" viewBox="0 0 68 68" style="transform:rotate(-90deg);position:absolute;inset:0;">
        <circle cx="34" cy="34" r="${r}" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" stroke-width="6"/>
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="6" stroke-linecap="round"
          stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}"/>
      </svg>
      <div style="position:relative;text-align:center;color:#ffffff;">
        <div style="font-size:16px;font-weight:800;line-height:1;">${clamped}%</div>
        <div style="font-size:7.5px;letter-spacing:0.1em;text-transform:uppercase;color:#e0f2fe;margin-top:2px;">Mastery</div>
      </div>
    </div>
  `;
}

function deriveFallbackDiagram(opts: PdfExportOptions): ConceptDiagramData | null {
  if (opts.diagram && opts.diagram.nodes.length >= 2) return opts.diagram;
  if (opts.summary?.diagram && opts.summary.diagram.nodes.length >= 2) return opts.summary.diagram;
  const latestMsgDiag = [...opts.messages].reverse().find((m) => m.diagram && m.diagram.nodes.length >= 2)?.diagram;
  if (latestMsgDiag) return latestMsgDiag;
  if (opts.summary && opts.summary.points.length >= 2) {
    return {
      title: `${opts.summary.topic} — Visual Flow`,
      style: "cards",
      nodes: opts.summary.points.slice(0, 4).map((pt) => {
        const parts = pt.split(":");
        if (parts.length >= 2) {
          return { label: parts[0]!.trim().slice(0, 50), detail: parts.slice(1).join(":").trim().slice(0, 130) };
        }
        return { label: pt.slice(0, 46), detail: "" };
      }),
    };
  }
  return null;
}

function buildDiagramHtml(diagram: ConceptDiagramData, theme: SubjectTheme): string {
  const nodes = diagram.nodes.slice(0, 6);
  if (nodes.length < 2) return "";

  const header = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div style="font-size:13px;font-weight:800;color:${theme.accentDark};letter-spacing:0.04em;">
        🧩 ${escapeHtml(diagram.title || "Concept Diagram")}
      </div>
      <span style="background:${theme.badgeBg};color:${theme.accentDark};padding:3px 10px;border-radius:999px;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;">
        ${diagram.style === "cycle" ? "Cycle Diagram" : diagram.style === "cards" ? "Visual Map" : "Flow Diagram"}
      </span>
    </div>
  `;

  if (diagram.style === "cards" || nodes.length >= 4) {
    const cards = nodes
      .map((n, i) => {
        const c = NODE_COLORS[i % NODE_COLORS.length]!;
        return `
          <div style="width:calc(50% - 6px);box-sizing:border-box;padding:10px 12px;border-radius:12px;background:${c.bg};border:1.5px solid ${c.border};">
            <div style="display:flex;align-items:center;gap:7px;margin-bottom:4px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:999px;background:${c.badge};color:#ffffff;font-size:10px;font-weight:800;flex-shrink:0;">${i + 1}</span>
              <span style="font-size:11.5px;font-weight:800;color:${c.title};line-height:1.25;">${escapeHtml(n.label)}</span>
            </div>
            ${n.detail ? `<div style="font-size:10.5px;color:#334155;line-height:1.45;padding-left:27px;">${escapeHtml(n.detail)}</div>` : ""}
          </div>
        `;
      })
      .join("");
    return `
      <div style="margin:16px 0;padding:14px 16px;border-radius:16px;background:#ffffff;border:1.5px solid ${theme.softBorder};page-break-inside:avoid;">
        ${header}
        <div style="display:flex;flex-wrap:wrap;gap:12px;">${cards}</div>
      </div>
    `;
  }

  const flowRows = nodes
    .map((n, i) => {
      const c = NODE_COLORS[i % NODE_COLORS.length]!;
      const isLast = i === nodes.length - 1;
      return `
        <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 13px;border-radius:12px;background:${c.bg};border:1.5px solid ${c.border};">
          <div style="width:24px;height:24px;border-radius:999px;background:${c.badge};color:#ffffff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${i + 1}</div>
          <div>
            <div style="font-size:12px;font-weight:800;color:${c.title};">${escapeHtml(n.label)}</div>
            ${n.detail ? `<div style="font-size:11px;color:#334155;margin-top:2px;line-height:1.45;">${escapeHtml(n.detail)}</div>` : ""}
          </div>
        </div>
        ${
          !isLast
            ? `<div style="text-align:center;line-height:1;margin:4px 0;">
                 <svg width="24" height="18" viewBox="0 0 24 18"><path d="M12 1v13M7 10l5 5 5-5" fill="none" stroke="${c.arrow}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
               </div>`
            : diagram.style === "cycle"
              ? `<div style="text-align:center;margin-top:6px;font-size:10px;font-weight:700;color:#059669;">↻ Repeats continuously as a cycle</div>`
              : ""
        }
      `;
    })
    .join("");

  return `
    <div style="margin:16px 0;padding:14px 16px;border-radius:16px;background:#ffffff;border:1.5px solid ${theme.softBorder};page-break-inside:avoid;">
      ${header}
      <div>${flowRows}</div>
    </div>
  `;
}

function buildPrintHtml(opts: PdfExportOptions, logoDataUrl: string | null): string {
  const theme = getSubjectTheme(opts.subject, opts.mode);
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

  const activeScore = opts.summary?.score ?? (typeof opts.score === "number" && opts.score > 0 ? opts.score : undefined);
  const mainDiagram = deriveFallbackDiagram(opts);

  const summaryBlock = opts.summary
    ? `
      <div style="margin:16px 0;padding:16px 18px;border-radius:16px;background:${theme.softBg};border:1.5px solid ${theme.softBorder};page-break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:12px;">
          <div style="font-size:14.5px;font-weight:800;color:${theme.accentDark};">🏆 Mastery Summary</div>
          <div style="background:${theme.accentDark};color:#ffffff;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:700;">
            ${opts.summary.score}% · ${escapeHtml(opts.summary.mastery_label)}
          </div>
        </div>
        <div style="height:7px;width:100%;background:rgba(15,23,42,0.1);border-radius:999px;overflow:hidden;margin-bottom:12px;">
          <div style="height:100%;width:${Math.max(8, Math.min(100, opts.summary.score))}%;background:${theme.headerGrad};border-radius:999px;"></div>
        </div>
        <p style="margin:0 0 10px 0;font-size:12.5px;color:#0f172a;line-height:1.6;">
          <strong style="color:${theme.accentDark};">Core Concept:</strong> ${escapeHtml(opts.summary.concept)}
        </p>
        ${
          opts.summary.points.length
            ? `<div style="margin-bottom:10px;padding:10px 12px;border-radius:12px;background:#ffffff;border:1px solid ${theme.softBorder};">
                <div style="font-size:10.5px;font-weight:800;color:${theme.accentDark};letter-spacing:0.12em;margin-bottom:5px;">KEY TAKEAWAYS</div>
                <ul style="margin:0;padding-left:18px;font-size:12px;color:#1e293b;line-height:1.6;">
                  ${opts.summary.points.map((p) => `<li style="margin-bottom:2px;">${escapeHtml(p)}</li>`).join("")}
                </ul>
              </div>`
            : ""
        }
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          ${
            opts.summary.understood.length
              ? `<div style="flex:1;min-width:220px;padding:9px 11px;border-radius:11px;background:#ecfdf5;border:1px solid #6ee7b7;">
                  <div style="font-size:10px;font-weight:800;color:#065f46;letter-spacing:0.1em;margin-bottom:5px;">✅ MASTERED</div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;">
                    ${opts.summary.understood
                      .map((u) => `<span style="background:#d1fae5;color:#065f46;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;">${escapeHtml(u)}</span>`)
                      .join("")}
                  </div>
                </div>`
              : ""
          }
          ${
            opts.summary.weak_areas.length
              ? `<div style="flex:1;min-width:220px;padding:9px 11px;border-radius:11px;background:#fffbeb;border:1px solid #fcd34d;">
                  <div style="font-size:10px;font-weight:800;color:#92400e;letter-spacing:0.1em;margin-bottom:5px;">🎯 REVISE NEXT</div>
                  <div style="display:flex;flex-wrap:wrap;gap:5px;">
                    ${opts.summary.weak_areas
                      .map((w) => `<span style="background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;">${escapeHtml(w)}</span>`)
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        </div>
        <div style="padding:10px 12px;border-radius:11px;background:#0f172a;color:#e0f2fe;font-size:12px;line-height:1.5;">
          <strong style="color:#38bdf8;">🚀 Practice Challenge:</strong> ${escapeHtml(opts.summary.practice)}
        </div>
      </div>
    `
    : "";

  const chatHtml = opts.messages
    .map((m) => {
      const isStudent = m.role === "student";
      const badgeColor =
        m.kind === "hint"
          ? { bg: "#fef3c7", fg: "#92400e", border: "#fcd34d", text: `💡 Progressive Hint${m.hintLevel ? ` (${m.hintLevel}/3)` : ""}` }
          : m.kind === "explain"
            ? { bg: "#e0e7ff", fg: "#3730a3", border: "#a5b4fc", text: "📘 Simple Explanation" }
            : m.kind === "check"
              ? { bg: "#d1fae5", fg: "#065f46", border: "#6ee7b7", text: "✅ Understanding Check" }
              : m.kind === "summary"
                ? { bg: "#fce7f3", fg: "#9d174d", border: "#f9a8d4", text: "🏆 Mastery Summary" }
                : { bg: theme.badgeBg, fg: theme.accentDark, border: theme.softBorder, text: "🤖 Socra AI" };

      const inlineDiagramHtml =
        !isStudent && m.diagram && (!mainDiagram || m.diagram.title !== mainDiagram.title)
          ? buildDiagramHtml(m.diagram, theme)
          : "";

      const mediaChipHtml = m.mediaPreview
        ? `<div style="margin-bottom:8px;">
             <img src="${m.mediaPreview}" alt="Student uploaded doubt" style="max-width:100%;max-height:240px;border-radius:10px;border:1.5px solid #93c5fd;display:block;"/>
             ${m.mediaLabel ? `<div style="font-size:10px;color:#334155;margin-top:3px;">📸 ${escapeHtml(m.mediaLabel)}</div>` : ""}
           </div>`
        : m.mediaLabel
          ? `<div style="display:inline-block;margin-bottom:6px;padding:3px 9px;border-radius:999px;background:#dbeafe;color:#1e40af;font-size:10.5px;font-weight:700;">
               ${m.mediaKind === "document" ? "📄" : m.mediaKind === "audio" ? "🎙️" : "📸"} ${escapeHtml(m.mediaLabel)}
             </div>`
          : "";

      return `
        <div style="margin-bottom:11px;padding:12px 14px;border-radius:14px;border:1.5px solid ${isStudent ? "#93c5fd" : badgeColor.border};background:${isStudent ? "#eff6ff" : "#ffffff"};border-left:5px solid ${isStudent ? "#2563eb" : badgeColor.border};page-break-inside:avoid;">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;">
            <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${isStudent ? "#2563eb" : badgeColor.bg};color:${isStudent ? "#ffffff" : badgeColor.fg};font-size:9.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;">
              ${isStudent ? `👤 ${escapeHtml(opts.studentName || "Student")}` : badgeColor.text}
            </span>
          </div>
          <div style="font-size:12.5px;color:#0f172a;line-height:1.65;">
            ${mediaChipHtml}
            ${formatSimpleMarkdown(m.text)}
          </div>
          ${inlineDiagramHtml}
        </div>
      `;
    })
    .join("");

  return `
    <div style="width:740px;padding:26px 30px 30px 30px;background:#f8fafc;color:#0f172a;font-family:'Inter','Noto Sans','Noto Sans Tamil','Noto Sans Devanagari','Noto Sans Malayalam','Noto Sans Kannada','Noto Sans Telugu',system-ui,-apple-system,sans-serif;box-sizing:border-box;">
      <!-- Colourful Gradient Cover Header -->
      <div style="border-radius:18px;background:${theme.headerGrad};padding:22px 24px;color:#ffffff;display:flex;justify-content:space-between;align-items:center;gap:16px;box-shadow:0 10px 24px rgba(15,23,42,0.16);margin-bottom:16px;">
        <div style="display:flex;align-items:center;gap:14px;min-width:0;">
          ${
            logoDataUrl
              ? `<img src="${logoDataUrl}" alt="Socratic AI" style="width:52px;height:52px;border-radius:14px;border:2px solid rgba(255,255,255,0.45);flex-shrink:0;object-fit:cover;"/>`
              : `<div style="width:52px;height:52px;border-radius:14px;background:rgba(255,255,255,0.16);display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">🎓</div>`
          }
          <div style="min-width:0;">
            <div style="font-size:9.5px;font-weight:800;letter-spacing:0.24em;text-transform:uppercase;color:#bae6fd;">Socratic AI · Visual Study Notes</div>
            <div style="font-size:21px;font-weight:800;line-height:1.2;margin-top:4px;word-break:break-word;">${escapeHtml(opts.topic || "Study Session")}</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
              ${opts.subject ? `<span style="background:rgba(255,255,255,0.18);padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:700;">📚 ${escapeHtml(opts.subject)}</span>` : ""}
              <span style="background:rgba(255,255,255,0.18);padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:700;">⚡ ${escapeHtml(modeLabel)}</span>
              <span style="background:rgba(255,255,255,0.18);padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:700;">📅 ${escapeHtml(dateStr)}</span>
            </div>
          </div>
        </div>
        ${activeScore !== undefined ? buildMasteryRingSvg(activeScore) : ""}
      </div>

      ${mainDiagram ? buildDiagramHtml(mainDiagram, theme) : ""}
      ${summaryBlock}

      <div style="display:flex;align-items:center;gap:8px;margin:18px 0 10px 0;">
        <span style="height:3px;width:22px;border-radius:999px;background:${theme.accent};display:inline-block;"></span>
        <span style="font-size:11px;font-weight:800;letter-spacing:0.16em;color:${theme.accentDark};text-transform:uppercase;">
          Guided Q&amp;A Notes &amp; Attachments
        </span>
      </div>
      ${chatHtml}

      <div style="margin-top:20px;padding:12px 16px;border-radius:12px;background:#0f172a;color:#cbd5e1;display:flex;justify-content:space-between;align-items:center;font-size:10px;">
        <span style="color:#38bdf8;font-weight:700;">Socratic AI v2.5 · Think Better. Learn Smarter.</span>
        <span>Created by Dhilip Kumar, the average college student</span>
      </div>
    </div>
  `;
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch("/icons/icon-192.png");
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportStudyNotesPdf(opts: PdfExportOptions): Promise<string> {
  const [{ default: html2canvas }, { jsPDF }, logoDataUrl] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
    loadLogoDataUrl(),
  ]);

  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-10000px";
  container.style.top = "0";
  container.style.zIndex = "-1";
  container.style.background = "#f8fafc";
  container.innerHTML = buildPrintHtml(opts, logoDataUrl || null);
  document.body.appendChild(container);

  try {
    const target = container.firstElementChild as HTMLElement | null;
    if (!target) throw new Error("Could not prepare PDF content.");
    // Wait briefly so web/system Indian fonts and inline images settle cleanly
    await new Promise((r) => setTimeout(r, 120));

    const canvas = await html2canvas(target, {
      scale: 2,
      backgroundColor: "#f8fafc",
      useCORS: true,
      allowTaint: true,
      logging: false,
    });

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const marginX = 4;
    const imgW = pageW - marginX * 2;
    const imgH = (canvas.height * imgW) / canvas.width;

    let remainingH = imgH;
    let offsetY = 0;
    const imgData = canvas.toDataURL("image/jpeg", 0.93);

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
        text: `My colourful Socratic AI study notes on "${opts.topic}"`,
        url: saved.uri,
        dialogTitle: "Save or Share Visual Study Notes PDF",
      });
      return fileName;
    }

    pdf.save(fileName);
    return fileName;
  } finally {
    container.remove();
  }
}
