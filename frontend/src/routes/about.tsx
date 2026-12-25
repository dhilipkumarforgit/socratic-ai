import { createFileRoute } from "@tanstack/react-router";
import { Cpu, Database, Layers, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () => pageHead("About & Architecture", "How Socratic AI works and its full technology architecture."),
  component: About,
});

const STACK = [
  { icon: Smartphone, title: "Mobile App & UI (v2.1)", desc: "React 19, Vite, Tailwind v4 + Capacitor 7 native Android APK with native Read Aloud TTS." },
  { icon: Cpu, title: "FastAPI Backend Brain", desc: "Python REST API managing Socratic tutoring, Free Chat banter, progressive hints & creator memory." },
  { icon: Layers, title: "Adaptive AI Layer", desc: "Gemini multimodal AI (Text, Vision & Audio) + Groq/OpenAI optional backup & local fallback." },
  { icon: Database, title: "Database & Auth", desc: "Supabase Auth + PostgreSQL with Row-Level Security (RLS) per student." },
];

function About() {
  return (
    <AppShell back title="About Socratic AI">
      <div className="flex flex-col items-center py-4 text-center">
        <Assistant size={64} />
        <h2 className="mt-4 text-xl font-bold tracking-tight">SOCRATIC AI</h2>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-cyan">Think Better. Learn Smarter. · v2.1</p>
        <p className="mt-3 text-sm text-muted-foreground">
          &ldquo;A normal AI gives you the answer. Socratic AI helps you discover the answer.&rdquo;
        </p>
      </div>

      {/* Permanent Creator Card */}
      <section className="free-chat-card mt-3 flex items-center gap-3.5 rounded-2xl p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/25 text-cyan">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan">Creator</p>
          <p className="text-base font-bold text-foreground">Dhilip Kumar</p>
          <p className="text-xs italic text-muted-foreground">the average college student</p>
        </div>
      </section>

      <section className="mt-4 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">System Architecture</h3>
        {STACK.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="tech-card flex items-start gap-3.5 rounded-2xl p-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-cyan">
              <Icon className="size-4.5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="text-xs text-muted-foreground">{desc}</span>
            </span>
          </div>
        ))}
      </section>

      <section className="tech-card mt-5 rounded-2xl p-4 text-xs leading-relaxed text-muted-foreground">
        <div className="mb-2 flex items-center gap-2 font-semibold text-foreground">
          <ShieldCheck className="size-4 text-cyan" />
          Security &amp; Privacy Design
        </div>
        <ul className="ml-4 list-disc space-y-1">
          <li>AI provider API keys stay strictly on the FastAPI backend — never inside the browser or APK.</li>
          <li>Passwords are never stored in plaintext (Supabase Auth or scrypt + random salt in local mode).</li>
          <li>Each student&apos;s sessions, mastery scores, and weak concepts are isolated per user ID.</li>
          <li>Unlimited free text chat + Free Chat banter across 7 languages: English, Tamil, Tanglish, Hindi, Malayalam, Kannada &amp; Telugu.</li>
        </ul>
      </section>
    </AppShell>
  );
}
