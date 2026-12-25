import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Brain, Footprints, Lightbulb, Sparkles } from "lucide-react";
import { useState } from "react";
import { Assistant } from "@/components/Assistant";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/welcome")({
  head: () => pageHead("Welcome", "Your personal AI tutor that helps you discover answers through intelligent questions."),
  component: Welcome,
});

const BENEFITS = [
  { icon: Brain, title: "Free Socratic Chat", desc: "One guiding question at a time — no spoon-feeding." },
  { icon: Footprints, title: "Photo, Voice & Read Aloud", desc: "Snap doubts, send voice notes, and listen to replies." },
  { icon: Lightbulb, title: "7 Indian Languages", desc: "English, Tamil, Tanglish, Hindi, Malayalam, Kannada & Telugu." },
];

function Welcome() {
  const [tab, setTab] = useState<"socratic" | "normal">("socratic");

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-5">
      <div className="flex items-center justify-between">
        <Assistant size={46} />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-cyan">
          <Sparkles className="size-3.5" />
          v1.0 Blueprint
        </span>
      </div>

      <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">Meet Socra · AI Learning Platform</p>
      <h1 className="mt-1.5 text-2xl font-bold leading-tight tracking-tight">
        Think Better. <span className="text-cyan text-glow">Learn Smarter.</span>
      </h1>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Don&apos;t just find answers — discover them. Built for school (6–12) and college students.
      </p>

      {/* Interactive comparison from Project Master Blueprint */}
      <div className="mt-4 rounded-2xl border border-border bg-card p-3">
        <div className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-xl bg-navy p-1">
          <button
            type="button"
            onClick={() => setTab("socratic")}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${tab === "socratic" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Socratic AI
          </button>
          <button
            type="button"
            onClick={() => setTab("normal")}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${tab === "normal" ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            Normal AI
          </button>
        </div>

        <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Student asks: &ldquo;What is Newton&apos;s first law?&rdquo;</p>
        {tab === "socratic" ? (
          <div className="space-y-1.5 text-xs leading-snug">
            <div className="rounded-xl rounded-tl-sm bg-accent/60 px-3 py-1.5 text-foreground">
              Have you noticed a moving bus suddenly stops, and your body moves forward?
            </div>
            <div className="ml-auto w-fit rounded-xl rounded-tr-sm bg-primary px-3 py-1 text-primary-foreground">
              Yes! Because of inertia?
            </div>
            <div className="rounded-xl rounded-tl-sm bg-accent/60 px-3 py-1.5 text-foreground">
              Excellent! Now connect that idea to what happens to a book resting on a table.
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            &ldquo;Newton&apos;s first law states that an object remains at rest or in uniform motion unless acted upon by an external unbalanced force...&rdquo;
            <span className="mt-1 block text-[11px] italic text-foreground/70">Easy to copy. Hard to remember.</span>
          </div>
        )}
      </div>

      <ul className="mt-3.5 space-y-2">
        {BENEFITS.map(({ icon: Icon, title, desc }) => (
          <li key={title} className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-cyan">
              <Icon className="size-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold leading-tight">{title}</span>
              <span className="text-[11px] text-muted-foreground">{desc}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto space-y-2 pt-4">
        <Link to="/login" className="glow flex items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition hover:brightness-110">
          Get Started <ArrowRight className="size-4" />
        </Link>
        <Link to="/login" className="block rounded-2xl border border-border bg-card py-3 text-center text-sm font-semibold transition hover:border-sky/50">
          Login to Your Account
        </Link>
      </div>
    </div>
  );
}
