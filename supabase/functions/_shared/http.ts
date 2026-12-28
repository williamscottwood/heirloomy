// What the Edge Functions share: CORS for the website, JSON replies and the
// project's own Supabase keys. (transcribe still has its own copy.)

// Browsers (the website) may call the functions; the mobile app is not a
// browser and ignores CORS. The session is still checked on every request.
const ALLOWED_ORIGINS = new Set([
  "https://heirloomy.com",
  "https://www.heirloomy.com",
  "https://heirloomy.vercel.app",
]);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowed = ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost:\d+$/.test(origin);
  if (!allowed) {
    return {};
  }
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-region",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function json(body: Record<string, unknown>, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function keyFrom(mapName: string, legacyName: string): string {
  // New API keys are provided as a JSON map; fall back to the legacy key.
  const keys = Deno.env.get(mapName);
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    if (parsed.default) return parsed.default;
  }
  return Deno.env.get(legacyName) ?? "";
}

export const publishableKey = () => keyFrom("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
export const secretKey = () => keyFrom("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
