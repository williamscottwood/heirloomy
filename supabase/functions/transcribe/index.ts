// POST raw audio bytes (Content-Type: audio/*) with the user's session in the
// Authorization header (supabase.functions.invoke does this). Returns
// { text } or { error }. The audio is not stored; only the clip's length is
// logged against the user, for the admin page's cost estimates.

import { createClient } from "npm:@supabase/supabase-js@2";

import { hasActiveSubscription } from "../_shared/entitlements.ts";
import { transcribe, TranscriptionError } from "../_shared/transcribe.ts";

// The app records 2-minute mono clips at 64 kbps (about 1 MB). Allow some
// headroom, but refuse anything big enough to be costly or abusive.
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

// Browsers (the website) may call this function; the mobile app is not a
// browser and ignores CORS. Only these sites are allowed, plus localhost for
// development. The session token is still checked on every request.
const ALLOWED_ORIGINS = new Set([
  "https://heirloomy.com",
  "https://www.heirloomy.com",
  "https://heirloomy.vercel.app",
]);

function corsHeaders(req: Request): Record<string, string> {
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

function json(body: Record<string, unknown>, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function publishableKey(): string {
  // New API keys are provided as a JSON map; fall back to the legacy anon key.
  const keys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    if (parsed.default) return parsed.default;
  }
  return Deno.env.get("SUPABASE_ANON_KEY") ?? "";
}

function secretKey(): string {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    if (parsed.default) return parsed.default;
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

/** Notes the clip's length. Never throws: the user's words come first. */
async function logTranscription(userId: string, durationMs: number): Promise<void> {
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", secretKey());
    const { error } = await admin.rpc("log_transcription", { for_user: userId, clip_ms: durationMs });
    if (error) console.error("log_transcription failed", error.message);
  } catch (err) {
    console.error("log_transcription failed", String(err));
  }
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  const reply = (body: Record<string, unknown>, status = 200) => json(body, status, cors);
  // The browser asks first whether it may send the request.
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") {
    return reply({ error: "Method not allowed" }, 405);
  }

  // 1. Who is calling? Verify the session token; never trust the client.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return reply({ error: "Sign in to use voice." }, 401);
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", publishableKey());
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) {
    return reply({ error: "Your session has expired. Sign in again." }, 401);
  }

  // 2. Is voice included in their plan?
  if (!(await hasActiveSubscription(userId))) {
    return reply({ error: "Voice descriptions need a subscription." }, 402);
  }

  // 3. Is this a reasonable audio clip?
  const contentType = req.headers.get("Content-Type") ?? "";
  if (!contentType.startsWith("audio/")) {
    return reply({ error: "Expected an audio recording." }, 415);
  }
  const declaredLength = Number(req.headers.get("Content-Length") ?? "0");
  if (declaredLength > MAX_AUDIO_BYTES) {
    return reply({ error: "That recording is too long." }, 413);
  }
  const audio = await req.blob();
  if (audio.size === 0) {
    return reply({ error: "The recording was empty." }, 400);
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return reply({ error: "That recording is too long." }, 413);
  }

  // 4. Transcribe.
  try {
    const { text, durationMs } = await transcribe(new Blob([audio], { type: contentType }));
    if (durationMs !== null) {
      await logTranscription(userId, durationMs);
    }
    return reply({ text });
  } catch (err) {
    console.error("transcribe failed", { userId, error: String(err) });
    const message =
      err instanceof TranscriptionError
        ? "Transcription is unavailable right now. Try again or type instead."
        : "Something went wrong. Try again or type instead.";
    return reply({ error: message }, 502);
  }
});
