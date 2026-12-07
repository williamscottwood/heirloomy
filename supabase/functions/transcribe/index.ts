// POST raw audio bytes (Content-Type: audio/*) with the user's session in the
// Authorization header (supabase.functions.invoke does this). Returns
// { text } or { error }. The audio is not stored.

import { createClient } from "npm:@supabase/supabase-js@2";

import { hasActiveSubscription } from "../_shared/entitlements.ts";
import { transcribe, TranscriptionError } from "../_shared/transcribe.ts";

// The app records 2-minute mono clips at 64 kbps (about 1 MB). Allow some
// headroom, but refuse anything big enough to be costly or abusive.
const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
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

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  // 1. Who is calling? Verify the session token; never trust the client.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return json({ error: "Sign in to use voice." }, 401);
  }
  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", publishableKey());
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) {
    return json({ error: "Your session has expired. Sign in again." }, 401);
  }

  // 2. Is voice included in their plan?
  if (!(await hasActiveSubscription(userId))) {
    return json({ error: "Voice descriptions need a subscription." }, 402);
  }

  // 3. Is this a reasonable audio clip?
  const contentType = req.headers.get("Content-Type") ?? "";
  if (!contentType.startsWith("audio/")) {
    return json({ error: "Expected an audio recording." }, 415);
  }
  const declaredLength = Number(req.headers.get("Content-Length") ?? "0");
  if (declaredLength > MAX_AUDIO_BYTES) {
    return json({ error: "That recording is too long." }, 413);
  }
  const audio = await req.blob();
  if (audio.size === 0) {
    return json({ error: "The recording was empty." }, 400);
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return json({ error: "That recording is too long." }, 413);
  }

  // 4. Transcribe.
  try {
    const text = await transcribe(new Blob([audio], { type: contentType }));
    return json({ text });
  } catch (err) {
    console.error("transcribe failed", { userId, error: String(err) });
    const message =
      err instanceof TranscriptionError
        ? "Transcription is unavailable right now. Try again or type instead."
        : "Something went wrong. Try again or type instead.";
    return json({ error: message }, 502);
  }
});
