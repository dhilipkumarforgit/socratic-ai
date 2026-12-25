import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { getStoredToken, localLogin, localLogout, localMe, localRegister, setStoredToken } from "@/lib/api";

export type OAuthProvider = "google" | "github";

export interface AppUser {
  id: string;
  email: string;
  displayName: string;
  user_metadata?: { display_name?: string };
}

type AuthContextValue = {
  session: Session | null;
  user: AppUser | null;
  authMode: "supabase" | "local_demo";
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithOAuth: (provider: OAuthProvider) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error: string | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function message(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

function mapSupabaseUser(u: User | null): AppUser | null {
  if (!u) return null;
  const meta = u.user_metadata ?? {};
  const candidate =
    meta["display_name"] ?? meta["full_name"] ?? meta["name"] ?? meta["user_name"];
  const dn = (typeof candidate === "string" && candidate.trim()) || u.email || "Student";
  return { id: u.id, email: u.email ?? "", displayName: dn, user_metadata: { display_name: dn } };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const useSupabase = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (useSupabase) {
      void supabase.auth.getSession().then(({ data, error }) => {
        if (!active) return;
        if (error) console.error("Could not restore Supabase session:", error.message);
        setSession(data.session);
        setUser(mapSupabaseUser(data.session?.user ?? null));
        setLoading(false);
      });
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (!active) return;
        setSession(nextSession);
        setUser(mapSupabaseUser(nextSession?.user ?? null));
        setLoading(false);
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    // Local Student Mode backed by FastAPI SQLite (hashed passwords + signed token).
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    void localMe(token)
      .then((u) => {
        if (!active) return;
        setUser({ id: u.id, email: u.email, displayName: u.display_name, user_metadata: { display_name: u.display_name } });
      })
      .catch(() => {
        if (!active) return;
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [useSupabase]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      authMode: useSupabase ? "supabase" : "local_demo",
      loading,
      async signIn(email, password) {
        if (useSupabase) {
          const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          return { error: error ? message(error) : null };
        }
        try {
          const res = await localLogin(email.trim(), password);
          setStoredToken(res.token);
          setUser({
            id: res.user.id,
            email: res.user.email,
            displayName: res.user.display_name,
            user_metadata: { display_name: res.user.display_name },
          });
          return { error: null };
        } catch (err) {
          return { error: message(err) };
        }
      },
      async signInWithOAuth(provider) {
        if (!useSupabase) {
          return { error: "Google and GitHub login require Cloud Supabase Auth." };
        }
        try {
          if (Capacitor.isNativePlatform()) {
            const { data, error } = await supabase.auth.signInWithOAuth({
              provider,
              options: {
                redirectTo: "edu.socraticai.app://login-callback",
                skipBrowserRedirect: true,
              },
            });
            if (error) return { error: message(error) };
            if (!data?.url) return { error: "Could not start sign-in. Check Supabase provider setup." };
            await Browser.open({ url: data.url, windowName: "_self" });
            return { error: null };
          }
          const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/login` : undefined;
          const { error } = await supabase.auth.signInWithOAuth({
            provider,
            options: redirectTo ? { redirectTo } : {},
          });
          return { error: error ? message(error) : null };
        } catch (err) {
          return { error: message(err) };
        }
      },
      async signUp(email, password, displayName) {
        if (useSupabase) {
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: { display_name: displayName.trim() },
              ...(typeof window !== "undefined" ? { emailRedirectTo: `${window.location.origin}/login` } : {}),
            },
          });
          return { error: error ? message(error) : null, needsEmailConfirmation: !error && !data.session };
        }
        try {
          const res = await localRegister(email.trim(), password, displayName.trim() || "Student");
          setStoredToken(res.token);
          setUser({
            id: res.user.id,
            email: res.user.email,
            displayName: res.user.display_name,
            user_metadata: { display_name: res.user.display_name },
          });
          return { error: null, needsEmailConfirmation: false };
        } catch (err) {
          return { error: message(err) };
        }
      },
      async signOut() {
        if (useSupabase) {
          const { error } = await supabase.auth.signOut();
          return { error: error ? message(error) : null };
        }
        const tok = getStoredToken();
        try {
          if (tok) await localLogout(tok);
        } catch {
          /* ignore network error during logout */
        }
        setStoredToken(null);
        setUser(null);
        return { error: null };
      },
      async resetPassword(email) {
        if (!useSupabase) {
          return { error: "Password reset emails are enabled once Supabase Auth is configured." };
        }
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          ...(typeof window !== "undefined" ? { redirectTo: `${window.location.origin}/login?reset=1` } : {}),
        });
        return { error: error ? message(error) : null };
      },
      async updatePassword(password) {
        if (!useSupabase) {
          return { error: "Password updates via email link require Supabase Auth configuration." };
        }
        const { error } = await supabase.auth.updateUser({ password });
        return { error: error ? message(error) : null };
      },
    }),
    [session, user, useSupabase, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
