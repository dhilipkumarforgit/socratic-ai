import { ArrowDown, ArrowRight, RefreshCw, Sparkles } from "lucide-react";
import type { ConceptDiagramData } from "@/lib/api";

const PALETTE = [
  {
    bg: "from-cyan-500/20 to-blue-600/20",
    border: "border-cyan-400/50",
    badge: "bg-cyan-400 text-slate-950",
    title: "text-cyan-200",
    arrow: "text-cyan-400",
  },
  {
    bg: "from-violet-500/20 to-indigo-600/20",
    border: "border-violet-400/50",
    badge: "bg-violet-400 text-slate-950",
    title: "text-violet-200",
    arrow: "text-violet-400",
  },
  {
    bg: "from-emerald-500/20 to-teal-600/20",
    border: "border-emerald-400/50",
    badge: "bg-emerald-400 text-slate-950",
    title: "text-emerald-200",
    arrow: "text-emerald-400",
  },
  {
    bg: "from-amber-500/20 to-orange-600/20",
    border: "border-amber-400/50",
    badge: "bg-amber-400 text-slate-950",
    title: "text-amber-200",
    arrow: "text-amber-400",
  },
  {
    bg: "from-pink-500/20 to-rose-600/20",
    border: "border-pink-400/50",
    badge: "bg-pink-400 text-slate-950",
    title: "text-pink-200",
    arrow: "text-pink-400",
  },
  {
    bg: "from-sky-500/20 to-blue-500/20",
    border: "border-sky-400/50",
    badge: "bg-sky-400 text-slate-950",
    title: "text-sky-200",
    arrow: "text-sky-400",
  },
];

export function ConceptDiagram({ diagram }: { diagram: ConceptDiagramData }) {
  const nodes = (diagram.nodes ?? []).slice(0, 6);
  if (nodes.length < 2) return null;

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-cyan-400/35 bg-[#040c20]/90 p-3 shadow-[0_0_24px_rgba(34,211,238,0.12)]">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {diagram.style === "cycle" ? (
            <RefreshCw className="size-3.5 shrink-0 text-emerald-400" />
          ) : (
            <Sparkles className="size-3.5 shrink-0 text-cyan-400" />
          )}
          <span className="truncate text-[11px] font-bold uppercase tracking-[0.14em] text-cyan-200">
            {diagram.title || "Concept Diagram"}
          </span>
        </div>
        <span className="shrink-0 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
          {diagram.style === "cycle" ? "Cycle" : diagram.style === "cards" ? "Key Cards" : "Flow Map"}
        </span>
      </div>

      {diagram.style === "cards" ? (
        <div className="grid grid-cols-2 gap-2">
          {nodes.map((node, i) => {
            const p = PALETTE[i % PALETTE.length]!;
            return (
              <div
                key={`${node.label}-${i}`}
                className={`rounded-xl border bg-gradient-to-br p-2.5 ${p.bg} ${p.border}`}
              >
                <div className="mb-1 flex items-center gap-1.5">
                  <span className={`grid size-4 shrink-0 place-items-center rounded-full text-[9.5px] font-extrabold ${p.badge}`}>
                    {i + 1}
                  </span>
                  <span className={`text-[11px] font-bold leading-tight ${p.title}`}>{node.label}</span>
                </div>
                {node.detail && <p className="text-[10.5px] leading-snug text-slate-200/90">{node.detail}</p>}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-1">
          {nodes.map((node, i) => {
            const p = PALETTE[i % PALETTE.length]!;
            const isLast = i === nodes.length - 1;
            return (
              <div key={`${node.label}-${i}`}>
                <div className={`flex items-start gap-2.5 rounded-xl border bg-gradient-to-r p-2.5 ${p.bg} ${p.border}`}>
                  <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-extrabold shadow-sm ${p.badge}`}>
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[11.5px] font-bold leading-tight ${p.title}`}>{node.label}</p>
                    {node.detail && (
                      <p className="mt-0.5 text-[10.5px] leading-snug text-slate-200/90">{node.detail}</p>
                    )}
                  </div>
                  {diagram.style === "cycle" && !isLast && (
                    <ArrowRight className={`mt-1 size-3.5 shrink-0 opacity-75 ${p.arrow}`} />
                  )}
                </div>
                {!isLast && (
                  <div className="flex justify-center py-0.5">
                    <ArrowDown className={`size-3.5 ${p.arrow}`} />
                  </div>
                )}
              </div>
            );
          })}
          {diagram.style === "cycle" && (
            <div className="flex items-center justify-center gap-1 pt-1 text-[10px] font-semibold text-emerald-300">
              <RefreshCw className="size-3" />
              <span>Repeats continuously</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
