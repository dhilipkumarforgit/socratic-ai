import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/integrations/auth/supabase-auth";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { registerPwa } from "@/lib/pwa";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#070D1C" },
      { name: "application-name", content: "Socratic AI" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Socratic AI" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { title: "Socratic AI — Think Better. Learn Smarter." },
      { name: "description", content: "An AI tutor that helps students discover answers through guided questions." },
      { name: "author", content: "Socratic AI" },
      { property: "og:title", content: "Socratic AI" },
      { property: "og:description", content: "An AI tutor that helps students discover answers through guided questions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/icon-192.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
        {/* Apply a saved light theme before paint; dark is the default. */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("socratic-theme")==="light")document.documentElement.classList.remove("dark")}catch(e){}` }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const ROOT_EXIT_PATHS = new Set(["/", "/welcome", "/login", "/dashboard"]);

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    registerPwa();
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let lastBackAt = 0;
    let disposed = false;
    let removeFn: (() => void) | undefined;

    void App.addListener("backButton", () => {
      const raw = router.state.location.pathname || "/";
      const normalized = raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw;

      if (ROOT_EXIT_PATHS.has(normalized)) {
        const now = Date.now();
        if (now - lastBackAt < 2000) {
          void App.exitApp();
        } else {
          lastBackAt = now;
          toast("Press back again to exit", { duration: 1800 });
        }
        return;
      }

      if (router.history.canGoBack()) {
        router.history.back();
        window.setTimeout(() => {
          const after = router.state.location.pathname || "/";
          const afterNorm = after.length > 1 && after.endsWith("/") ? after.slice(0, -1) : after;
          if (afterNorm === normalized) {
            void router.navigate({ to: "/dashboard" });
          }
        }, 80);
      } else {
        void router.navigate({ to: "/dashboard" });
      }
    }).then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        removeFn = () => void handle.remove();
      }
    });

    return () => {
      disposed = true;
      removeFn?.();
    };
  }, [router]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !isSupabaseConfigured()) return;
    let disposed = false;
    let removeFn: (() => void) | undefined;

    void App.addListener("appUrlOpen", ({ url }) => {
      if (!url || !url.startsWith("edu.socraticai.app://login-callback")) return;
      void (async () => {
        await Browser.close().catch(() => {});
        try {
          const parsed = new URL(url);
          const hashParams = new URLSearchParams(parsed.hash.startsWith("#") ? parsed.hash.slice(1) : parsed.hash);
          const errParam = parsed.searchParams.get("error") || hashParams.get("error");
          if (errParam) {
            void router.navigate({ to: "/login", search: { error: errParam } });
            return;
          }
          const code = parsed.searchParams.get("code");
          if (code) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (error) {
              toast.error(error.message || "Sign-in failed. Please try again.");
              void router.navigate({ to: "/login", search: { error: "oauth_failed" } });
              return;
            }
            void router.navigate({ to: "/dashboard" });
            return;
          }
          const accessToken = hashParams.get("access_token");
          const refreshToken = hashParams.get("refresh_token");
          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) {
              toast.error(error.message || "Sign-in failed. Please try again.");
              void router.navigate({ to: "/login", search: { error: "oauth_failed" } });
              return;
            }
            void router.navigate({ to: "/dashboard" });
          }
        } catch {
          toast.error("Could not complete sign-in. Please try again.");
          void router.navigate({ to: "/login", search: { error: "oauth_failed" } });
        }
      })();
    }).then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        removeFn = () => void handle.remove();
      }
    });

    return () => {
      disposed = true;
      removeFn?.();
    };
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </AuthProvider>
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
