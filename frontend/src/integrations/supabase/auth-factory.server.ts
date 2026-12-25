import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export type AuthenticatedRequest = { userId: string; claims: Record<string, unknown>; accessToken: string };

export async function authenticateRequest(request: Request): Promise<AuthenticatedRequest | null> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  const accessToken = authorization.slice(7).trim();
  if (!accessToken || accessToken.split(".").length !== 3) return null;
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) throw new Error("Supabase server environment is not configured.");
  const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${accessToken}` } } });
  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data.user) return null;
  return { userId: data.user.id, claims: { sub: data.user.id, email: data.user.email ?? null }, accessToken };
}
