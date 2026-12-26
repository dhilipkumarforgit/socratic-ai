import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Brain, Footprints, Lightbulb, Sparkles } from "lucide-react";
import { useState } from "react";
import { Assistant } from "@/components/Assistant";
import { NeuralOrb3D } from "@/components/NeuralOrb3D";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/welcome")({
  head: () => pageHead("Welcome", "Your personal AI tutor that helps you discover answers through intelligent questions."),
  component: Welcome,
});

const BENEFITS = [
  { icon: Brain, title: "Free Chat + Socratic Tutor", desc: "Playful banter or step-by-step discovery — zero credits for text." },
  { icon: Footprints, title: "Photo, Voice & Read Aloud", desc: "Snap doubts, send voice notes, and listen natively on Android." },
  { icon: Lightbulb, title: "7 Indian Languages + PDF Notes", desc: "Export study notes to PDF in Tamil, Tanglish, Hindi, Malayalam & more." },
];

const PARTICLES = [
  { left: "14%", bottom: "26%", size: 4, dur: "4.2s", delay: "0s" },
  { left: "26%", bottom: "18%", size: 3, dur: "5.4s", delay: "1.1s" },
  { left: "78%", bottom: "22%", size: 5, dur: "4.8s", delay: "0.4s" },
  { left: "86%", bottom: "32%", size: 3, dur: "5.1s", delay: "1.7s" },
  { left: "52%", bottom: "14%", size: 4, dur: "3.9s", delay: "0.9s" },
];

function Welcome() {
  const [tab, setTab] = useState<"socratic" | "normal">("socratic");

  return (
    <div className="sci-fi-bg relative mx-auto flex min-h-dvh max-w-md flex-col overflow-hidden px-5 py-5 text-white">
      {/* Floating glowing particles */}
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="particle-dot"
          style={{
            left: p.left,
            bottom: p.bottom,
            width: p.size,
            height: p.size,
            ["--dur" as string]: p.dur,
            ["--delay" as string]: p.delay,
          }}
        />
      ))}

      {/* Top badge */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-sky/90">3D Neural Core · Live</span>
        <span className="holo-card inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-cyan">
          <Sparkles className="size-3" />
          v2.4
        </span>
      </div>

      {/* Hero Interactive 3D WebGL Neural Orb + Floating Socra Robot */}
      <div className="relative z-10 flex flex-col items-center pt-2 text-center">
        <div className="relative grid size-[210px] place-items-center">
          <NeuralOrb3D size={210} className="absolute inset-0" />
          <div className="pointer-events-none relative z-10">
            <Assistant size={86} hero live={false} />
          </div>
        </div>
        <span className="holo-platform -mt-2 h-3.5 w-36 rounded-full" />
        <h1 className="mt-2.5 text-3xl font-bold tracking-[0.12em]">
          SOCRATIC <span className="text-cyan text-glow">AI</span>
        </h1>
        <p className="mt-1 text-xs font-medium tracking-[0.14em] text-sky/80">
          Think Better. Learn Smarter.
        </p>
      </div>

      {/* Interactive comparison from Project Master Blueprint */}
      <div className="holo-card holo-sheen relative z-10 mt-5 rounded-3xl p-3.5">
        <div className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#030816]/80 p-1">
          <button
            type="button"
            onClick={() => setTab("socratic")}
            className={`rounded-xl py-1.5 text-xs font-semibold transition ${tab === "socratic" ? "bg-primary text-primary-foreground shadow-[0_0_16px_rgba(59,130,246,0.6)]" : "text-muted-foreground hover:text-foreground"}`}
          >
            Socratic AI
          </button>
          <button
            type="button"
            onClick={() => setTab("normal")}
            className={`rounded-xl py-1.5 text-xs font-semibold transition ${tab === "normal" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Normal AI
          </button>
        </div>

        <p className="mb-2 text-[11px] font-medium text-sky/75">Student asks: &ldquo;What is Newton&apos;s first law?&rdquo;</p>
        {tab === "socratic" ? (
          <div className="space-y-1.5 text-xs leading-snug">
            <div className="rounded-xl rounded-tl-sm border border-sky/25 bg-sky/10 px-3 py-2 text-white">
              Have you noticed a moving bus suddenly stops, and your body moves forward?
            </div>
            <div className="ml-auto w-fit rounded-xl rounded-tr-sm bg-primary px-3 py-1.5 text-white shadow-[0_0_12px_rgba(59,130,246,0.4)]">
              Yes! Because of inertia?
            </div>
            <div className="rounded-xl rounded-tl-sm border border-sky/25 bg-sky/10 px-3 py-2 text-white">
              Excellent! Now connect that idea to a book resting on a table.
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-white/75">
            &ldquo;Newton&apos;s first law states that an object remains at rest or in uniform motion unless acted upon by an external unbalanced force...&rdquo;
            <span className="mt-1 block text-[11px] italic text-sky/60">Easy to copy. Hard to remember.</span>
          </div>
        )}
      </div>

      <ul className="relative z-10 mt-4 space-y-2">
        {BENEFITS.map(({ icon: Icon, title, desc }) => (
          <li key={title} className="holo-card flex items-center gap-3 rounded-2xl px-3.5 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-sky/30 bg-sky/10 text-cyan">
              <Icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold leading-tight text-white">{title}</span>
              <span className="text-[11px] text-white/65">{desc}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="relative z-10 mt-auto space-y-2.5 pt-5">
        <Link
          to="/login"
          className="animate-core-breathe flex items-center justify-center gap-2 rounded-2xl border border-sky/60 bg-gradient-to-r from-primary to-sky/80 py-3.5 text-sm font-bold text-white transition hover:brightness-110 active:scale-[0.99]"
        >
          Get Started <ArrowRight className="size-4" />
        </Link>
        <Link
          to="/login"
          className="holo-card block rounded-2xl py-3 text-center text-sm font-semibold text-cyan transition hover:border-sky/70"
        >
          Login to Your Account
        </Link>
      </div>
    </div>
  );
}
