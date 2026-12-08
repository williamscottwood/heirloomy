/**
 * Who is telling the story in a recording ("Aunt Mary"), and the gentle
 * questions offered while recording. Shared by the app and the website.
 */
import type { AppSupabaseClient } from "./client";
import type { EntryRecording } from "./types";

export const MAX_SPEAKER_LENGTH = 80;

/** Trims a speaker name; empty means null. */
export function cleanSpeaker(name: string | null | undefined): string | null {
  const trimmed = (name ?? "").trim();
  return trimmed ? trimmed : null;
}

/** Returns an error message for the user, or null if the name is fine. */
export function validateSpeaker(name: string | null): string | null {
  return name && name.length > MAX_SPEAKER_LENGTH
    ? `Keep the name under ${MAX_SPEAKER_LENGTH} characters.`
    : null;
}

/**
 * Names the user has given to recordings before, most recent first, without
 * repeats (ignoring case): quick choices for "Who's telling it?". RLS limits
 * this to the user's own recordings. Returns [] if they can't be loaded.
 */
export async function listSpeakers(client: AppSupabaseClient, limit = 6): Promise<string[]> {
  // Only the user's own recordings (family albums shared with them are
  // readable too). The session is read locally, without a network request.
  const { data: auth } = await client.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) {
    return [];
  }
  const { data, error } = await client
    .from("entry_recordings")
    .select("speaker")
    .eq("user_id", userId)
    .not("speaker", "is", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    return [];
  }
  const rows: Pick<EntryRecording, "speaker">[] = data ?? [];
  const seen = new Set<string>();
  const names: string[] = [];
  for (const row of rows) {
    const name = cleanSpeaker(row.speaker);
    if (name && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      names.push(name);
      if (names.length >= limit) break;
    }
  }
  return names;
}

/**
 * Sets (or clears, with an empty name) who is telling a saved recording.
 * Throws an Error with a message that is safe to show the user.
 */
export async function setRecordingSpeaker(
  client: AppSupabaseClient,
  recordingId: string,
  name: string | null,
): Promise<void> {
  const speaker = cleanSpeaker(name);
  const invalid = validateSpeaker(speaker);
  if (invalid) {
    throw new Error(invalid);
  }
  const { data, error } = await client
    .from("entry_recordings")
    .update({ speaker })
    .eq("id", recordingId)
    .select("id");
  if (error) {
    throw new Error(`Saving the name failed: ${error.message}`);
  }
  const updated: Pick<EntryRecording, "id">[] = data ?? [];
  if (updated.length === 0) {
    throw new Error("That recording no longer exists.");
  }
}

/** Gentle questions shown behind "Need ideas?" while recording. */
export const RECORDING_PROMPTS: readonly string[] = [
  "What is it, and what is it made of?",
  "Who did it first belong to? How did it come to you?",
  "Where did it come from: a place, a shop, a country?",
  "Do you remember it being used? On what occasions?",
  "Is there a story or a person you think of when you see it?",
  "Why does it matter to you? Who should have it one day?",
];
