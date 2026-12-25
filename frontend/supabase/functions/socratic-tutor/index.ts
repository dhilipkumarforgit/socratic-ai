// Independent Supabase Edge Function for Gemini-powered Socratic tutoring.
// Deploy with: supabase functions deploy socratic-tutor
// Set secrets: supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.5-flash
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Authentication required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  const model = Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash";
  if (!supabaseUrl || !anonKey || !geminiKey) return json({ error: "Server configuration is incomplete" }, 500);

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return json({ error: "Invalid or expired session" }, 401);

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const question = typeof input.question === "string" ? input.question.trim() : "";
  const subject = typeof input.subject === "string" ? input.subject.trim().slice(0, 120) : "General";
  const level = ["beginner", "intermediate", "advanced"].includes(String(input.level)) ? String(input.level) : "beginner";
  const language = ["en", "ta", "tanglish", "hi"].includes(String(input.language)) ? String(input.language) : "en";
  const history = Array.isArray(input.history) ? input.history.slice(-12) : [];
  if (!question || question.length > 4000) return json({ error: "Question must contain 1–4000 characters" }, 400);

  const languageNames: Record<string, string> = { en: "English", ta: "Tamil", tanglish: "Tanglish", hi: "Hindi" };
  const systemInstruction = `You are Socra, a patient Socratic tutor for school and college students. Teach ${subject}. Student level: ${level}. Respond in ${languageNames[language]}. Guide with ONE clear, short question at a time. Do not immediately reveal the final answer. Start from what the learner already knows. For beginner learners, use very simple words, familiar examples, and tiny steps; never use unexplained jargon. If the learner is stuck, give one small hint, then an easier guiding question. If they remain stuck, explain the concept simply and check understanding. Correct misconceptions kindly. Never shame the learner. Keep the response concise. Do not claim to have saved anything.`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [...history, { role: "user", parts: [{ text: question }] }],
      generationConfig: { temperature: 0.55, maxOutputTokens: 700 },
    }),
  });
  if (!response.ok) {
    // Do not expose provider response bodies or secret-related details to the client.
    return json({ error: "The tutor is temporarily unavailable. Please try again." }, 502);
  }
  const payload = await response.json();
  const text = payload?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("").trim();
  if (!text) return json({ error: "The tutor could not prepare a response. Please try again." }, 502);
  return json({ reply: text, model, userId: user.id });
});
