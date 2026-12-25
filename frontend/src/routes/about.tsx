import { createFileRoute } from "@tanstack/react-router";
import { Cpu, Database, Layers, ShieldCheck, Smartphone } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Assistant } from "@/components/Assistant";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: () => pageHead("About & Architecture", "How Socratic AI works and its full technology architecture."),
  component: About,
});

const STACK = [
  { icon: Smartphone, title: "Mobile UI & Packaging", desc: "React 19, Vite, Tailwind v4 + Capacitor-ready Android packaging." },
  { icon: Cpu, title: "FastAPI Backend Brain", desc: "Python REST API managing Socratic prompts, progressive hints, scoring & weak concepts." },
  { icon: Layers, title: "Adaptive AI Layer", desc: "Gemini API (default) + OpenAI API support, with local pedagogical fallback." },
  { icon: Database, title: "Database & Auth", desc: "Supabase Auth + PostgreSQL with Row-Level Security (RLS) per student." },
];

function About() {
  return (
    <AppShell back title="About Socratic AI">
      <div className="flex flex-col items-center py-4 text-center">
        <Assistant size={64} />
        <h2 className="mt-4 text-xl font-bold tracking-tight">SOCRATIC AI</h2>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-cyan">Think Better. Learn Smarter.</p>
        <p className="mt-3 text-sm text-muted-foreground">
          &ldquo;A normal AI gives you the answer. Socratic AI helps you discover the answer.&rdquo;
        </p>
      </div>

      <section className="mt-4 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">System Architecture</h3>
        {STACK.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="flex items-start gap-3.5 rounded-2xl border border-border bg-card p-3.5">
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

      <section className="mt-5 rounded-2xl border border-border bg-card p-4 text-xs leading-relaxed text-muted-foreground">
        <div className="mb-2 flex items-center gap-2 font-semibold text-foreground">
          <ShieldCheck className="size-4 text-cyan" />
          Security &amp; Privacy Design
        </div>
        <ul className="ml-4 list-disc space-y-1">
          <li>AI provider API keys stay strictly on the FastAPI / Edge server — never inside the browser or APK.</li>
          <li>Passwords are never stored in plaintext (Supabase Auth or scrypt + random salt in local mode).</li>
          <li>Each student&apos;s sessions, mastery scores, and weak concepts are isolated per user ID.</li>
          <li>Full support for English, Tamil, Tanglish, and Hindi across all subjects.</li>
        </ul>
      </section>
    </AppShell>
  );
}
