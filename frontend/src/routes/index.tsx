import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Assistant } from "@/components/Assistant";
import { useAuth } from "@/integrations/auth/supabase-auth";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () => pageHead("Welcome", "Socratic AI — Think Better. Learn Smarter."),
  component: Splash,
});

function Splash() {
  const navigate = useNavigate();
  const { user, loading: isPending } = useAuth();
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setElapsed(true), 1800);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!elapsed) return;
    if (user) navigate({ to: "/dashboard" });
    else if (!isPending) navigate({ to: "/welcome" });
  }, [elapsed, user, isPending, navigate]);
  return (
    <div className="grid-bg flex min-h-dvh flex-col items-center justify-center gap-7 bg-navy text-navy-foreground">
      <div className="animate-in zoom-in-75 fade-in duration-700">
        <Assistant size={92} />
      </div>
      <div className="text-center animate-in fade-in slide-in-from-bottom-3 duration-700">
        <h1 className="text-glow text-3xl font-bold tracking-[0.2em]">SOCRATIC AI</h1>
        <p className="mt-2 text-sm text-navy-foreground/70">Think Better. Learn Smarter.</p>
      </div>
      <div className="mt-4 flex gap-1.5" aria-label="Loading" role="status">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2 animate-bounce rounded-full bg-sky" style={{ animationDelay: `${i * 150}ms` }} />
        ))}
      </div>
    </div>
  );
}
