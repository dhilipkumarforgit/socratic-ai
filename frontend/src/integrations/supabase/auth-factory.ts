import { supabase } from "./client";

export interface AuthUser {
  id: string;
  email?: string | null;
}

export interface AuthSession {
  access_token: string;
  user: AuthUser;
}

export interface AuthImplementation {
  getUser(): Promise<{ data: { user: AuthUser | null }; error: Error | null }>;
  getSession(): Promise<{ data: { session: AuthSession | null }; error: Error | null }>;
}

export async function getAuth(): Promise<AuthImplementation> {
  return {
    async getUser() {
      const { data, error } = await supabase.auth.getUser();
      return { data: { user: data.user ? { id: data.user.id, email: data.user.email ?? null } : null }, error };
    },
    async getSession() {
      const { data, error } = await supabase.auth.getSession();
      return {
        data: { session: data.session ? { access_token: data.session.access_token, user: { id: data.session.user.id, email: data.session.user.email ?? null } } : null },
        error,
      };
    },
  };
}

export async function getCloudAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function getRealtimeAccessToken(): Promise<string | null> {
  return getCloudAccessToken();
}
