import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";
import { useAuth } from "@/integrations/auth/supabase-auth";
import { initUser, useAppState } from "@/lib/store";

// Mobile-first frame: max phone width, sticky header, optional back button & bottom nav.
// Signed-in screens wait for the student's saved data; signed-out visitors go to /login.
export function AppShell({
  title,
  back,
  right,
  children,
  requireLogin = true,
  footer,
  showNav = false,
}: {
  title?: string;
  back?: boolean;
  right?: ReactNode;
  children: ReactNode;
  requireLogin?: boolean;
  footer?: ReactNode;
  showNav?: boolean;
}) {
  const navigate = useNavigate();
  const router = useRouter();
  const { user, loading: isPending } = useAuth();
  const app = useAppState();
  const userId = user?.id;
  const userName = (user?.user_metadata?.display_name as string | undefined) ?? user?.email ?? null;
  useEffect(() => {
    if (!requireLogin) return;
    if (userId) void initUser(userId, userName);
    else if (!isPending) navigate({ to: "/login" });
  }, [requireLogin, userId, userName, isPending, navigate]);
  const waiting = requireLogin && !(userId && app.ready && app.userId === userId);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      {(title || back) && (
        <header className="sticky top-0 z-10 grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2 border-b border-sky/20 bg-background/85 px-4 py-3 backdrop-blur-lg">
          {back ? (
            <button
              aria-label="Back"
              onClick={() => {
                const before = router.state.location.pathname;
                if (router.history.canGoBack()) {
                  router.history.back();
                  window.setTimeout(() => {
                    if (router.state.location.pathname === before) {
                      void navigate({ to: "/dashboard" });
                    }
                  }, 80);
                } else {
                  void navigate({ to: "/dashboard" });
                }
              }}
              className="grid size-10 place-items-center rounded-full hover:bg-muted"
            >
              <ArrowLeft className="size-5" />
            </button>
          ) : (
            <span />
          )}
          <h1 className="truncate text-base font-semibold">{title}</h1>
          <div className="flex items-center gap-1">{right}</div>
        </header>
      )}
      <main className={`flex-1 px-4 py-5 animate-in fade-in slide-in-from-bottom-2 duration-300 ${showNav ? "pb-8" : ""}`}>
        {waiting ? (
          <div role="status" className="flex flex-col items-center gap-4 py-24 text-sm text-muted-foreground">
            <span className="relative grid size-14 place-items-center">
              <span className="animate-orbit absolute inset-0 rounded-full border-2 border-sky/20 border-t-sky" />
              <span className="animate-orbit-rev absolute inset-2 rounded-full border-2 border-primary/20 border-b-cyan" />
            </span>
            Loading your learning space…
          </div>
        ) : (
          <>
            {requireLogin && app.error && <p role="alert" className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{app.error}</p>}
            {children}
          </>
        )}
      </main>
      {!waiting && (footer ?? (showNav ? <BottomNav /> : null))}
    </div>
  );
}

export function OptionCard({ active, onClick, title, desc, icon }: { active: boolean; onClick: () => void; title: string; desc?: string; icon?: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-4 text-left transition ${active ? "border-sky bg-primary/15 glow" : "border-border bg-card hover:border-sky/50"}`}
    >
      {icon ? <span className="grid size-10 place-items-center rounded-xl bg-muted text-cyan">{icon}</span> : <span />}
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        {desc && <span className="block text-sm text-muted-foreground">{desc}</span>}
      </span>
      <span className={`size-5 rounded-full border-2 ${active ? "border-sky bg-sky shadow-[inset_0_0_0_3px_var(--card)]" : "border-border"}`} />
    </button>
  );
}

export { Link };
