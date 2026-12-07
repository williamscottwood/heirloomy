import { transcribeAudio } from "@app/shared";

import { supabase } from "./supabase";

/**
 * Sends a recorded clip (.m4a bytes) to the `transcribe` Edge Function and
 * returns the text. Throws an Error with a message that is safe to show the user.
 */
export function transcribeRecording(audio: ArrayBuffer): Promise<string> {
  return transcribeAudio(supabase, audio, "audio/mp4");
}
