import { Link, useRouterState } from "@tanstack/react-router";
import { Brain, Home, LayoutGrid, TrendingUp, User } from "lucide-react";

const LEFT_ITEMS = [
  { to: "/dashboard" as const, label: "Home", icon: Home },
  { to: "/history" as const, label: "Progress", icon: TrendingUp },
];

const RIGHT_ITEMS = [
  { to: "/modes" as const, label: "Modes", icon: LayoutGrid },
  { to: "/settings" as const, label: "Profile", icon: User },
];

// Futuristic translucent bottom navigation bar with a raised glowing neural Free Chat button.
export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      aria-label="Main navigation"
      className="bottom-nav-shell sticky bottom-0 z-20 mx-auto w-full max-w-md px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2"
    >
      <div className="grid grid-cols-5 items-end">
        {LEFT_ITEMS.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center gap-0.5 py-1 text-[10px] font-medium transition ${active ? "text-cyan" : "text-muted-foreground hover:text-foreground"}`}
            >
              <span className={`grid size-8 place-items-center rounded-xl transition ${active ? "bg-sky/15 shadow-[0_0_14px_rgba(56,189,248,0.35)]" : ""}`}>
                <Icon className="size-4.5" />
              </span>
              {label}
            </Link>
          );
        })}

        {/* Raised Glowing Neural Core Button → Instant Free Chat */}
        <div className="flex flex-col items-center">
          <Link
            to="/chat"
            search={{ mode: "free", free: "1" }}
            aria-label="Open Free Chat"
            className="animate-core-breathe -mt-7 grid size-14 place-items-center rounded-full border border-sky/80 bg-gradient-to-br from-sky via-primary to-indigo-600 text-white transition active:scale-95"
          >
            <Brain className="size-7 drop-shadow-[0_0_8px_rgba(255,255,255,0.65)]" />
          </Link>
          <span className="mt-1 text-[10px] font-semibold text-cyan">Socra</span>
        </div>

        {RIGHT_ITEMS.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || (to === "/settings" && ["/language", "/level", "/about"].includes(pathname));
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center gap-0.5 py-1 text-[10px] font-medium transition ${active ? "text-cyan" : "text-muted-foreground hover:text-foreground"}`}
            >
              <span className={`grid size-8 place-items-center rounded-xl transition ${active ? "bg-sky/15 shadow-[0_0_14px_rgba(56,189,248,0.35)]" : ""}`}>
                <Icon className="size-4.5" />
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
