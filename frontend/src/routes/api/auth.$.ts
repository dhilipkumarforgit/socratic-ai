import { createFileRoute } from "@tanstack/react-router";

function retired() {
  return new Response("This authentication endpoint has been retired. The app now uses Supabase Auth directly.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export const Route = createFileRoute("/api/auth/$")({
  server: { handlers: { GET: () => retired(), POST: () => retired() } },
});
