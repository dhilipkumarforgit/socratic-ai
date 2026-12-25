// Independent Supabase client with safe configuration detection.
// When VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are not yet set,
// the app boots cleanly in Local Student Mode backed by the FastAPI SQLite store.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

function getEnv() {
  const runtimeEnv = typeof process !== "undefined" ? process.env : {};
  const key = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || runtimeEnv["SUPABASE_PUBLISHABLE_KEY"] || "").trim();
  const rawUrl = (import.meta.env["VITE_SUPABASE_URL"] || runtimeEnv["SUPABASE_URL"] || "").trim();
  const normalizedUrl = rawUrl.replace("nxjgracsnhpdmuvyqvlm.supabase.co", "nxjgracsmhpdmuvyqvlm.supabase.co");
  const url = normalizedUrl || (key.startsWith("sb_publishable_") ? "https://nxjgracsmhpdmuvyqvlm.supabase.co" : "");
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  const { url, key } = getEnv();
  return Boolean(url && key && !url.includes("YOUR_PROJECT_REF"));
}

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function serverSupabaseUrl(publicUrl: string, supabaseKey: string): string | undefined {
  if (typeof window !== "undefined" || typeof process === "undefined") return undefined;
  const serverUrl = process.env["SUPABASE_URL"]?.replace(/\/+$/, "");
  if (!serverUrl || serverUrl === publicUrl || process.env["SUPABASE_PUBLISHABLE_KEY"] !== supabaseKey) return undefined;
  return serverUrl;
}

function createSupabaseFetch(supabaseUrl: string, supabaseKey: string): typeof fetch {
  const publicUrl = supabaseUrl.replace(/\/+$/, "");
  const serverUrl = serverSupabaseUrl(publicUrl, supabaseKey);
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }
    headers.set("apikey", supabaseKey);
    if (serverUrl) {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith(`${publicUrl}/`)) {
        const target = serverUrl + url.slice(publicUrl.length);
        const request = typeof input === "string" || input instanceof URL ? target : new Request(target, input);
        return fetch(request, { ...init, headers });
      }
    }
    return fetch(input, { ...init, headers });
  };
}

function createSupabaseClient() {
  const { url, key } = getEnv();
  if (!url || !key) {
    throw new Error("Supabase environment variables are not configured. Using Local Student Mode.");
  }
  return createClient<Database>(url, key, {
    global: { fetch: createSupabaseFetch(url, key) },
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;

export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});
