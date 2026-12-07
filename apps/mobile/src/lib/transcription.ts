import { FunctionsHttpError } from "@app/shared";
import { File } from "expo-file-system";

import { supabase } from "./supabase";

/**
 * Sends a recorded clip (.m4a) to the `transcribe` Edge Function and returns
 * the text. The function checks the session and calls the speech-to-text
 * provider; no API keys live in the app. Throws an Error with a message that
 * is safe to show the user.
 */
export async function transcribeRecording(uri: string): Promise<string> {
  const audio = await new File(uri).arrayBuffer();

  const { data, error } = await supabase.functions.invoke<{ text: string }>("transcribe", {
    body: audio,
    headers: { "Content-Type": "audio/mp4" },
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
