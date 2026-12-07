import { FunctionsHttpError } from "@supabase/supabase-js";

import type { AppSupabaseClient } from "./client";

/**
 * Sends a recorded clip to the `transcribe` Edge Function and returns the
 * text ("" if no speech was heard). The function checks the session and calls
 * the speech-to-text provider; no API keys live in the apps. Used by the
 * mobile app (.m4a bytes) and the website (browser recordings).
 * Throws an Error with a message that is safe to show the user.
 */
export async function transcribeAudio(
  client: AppSupabaseClient,
  audio: ArrayBuffer | Blob,
  contentType: string,
): Promise<string> {
  const { data, error } = await client.functions.invoke<{ text: string }>("transcribe", {
    body: audio,
    headers: { "Content-Type": contentType },
  });

  if (error) {
    if (error instanceof FunctionsHttpError) {
      // The function returns { error: "<message for the user>" }.
      const body: unknown = await error.context.json().catch(() => null);
      if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
        throw new Error(body.error);
      }
    }
    throw new Error("Transcription failed. Check your connection and try again.");
  }

  return data?.text ?? "";
}
