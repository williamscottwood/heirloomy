/**
 * Family memories: voice recordings that relatives an album is shared with
 * add to the owner's heirlooms (step 9b). Stored in entry_recordings with
 * user_id = the album owner and added_by = the relative, files in the
 * owner's folder, words in `transcript`. Shared by the app and the website.
 */
import type { AppSupabaseClient } from "./client";
import { removeUploadedTakes, uploadTakes, type NewTake, type RecordingWithUrl } from "./entries";

export const MAX_MEMORY_TRANSCRIPT_LENGTH = 2000;
/** Also enforced by a database trigger. */
export const MAX_MEMORIES_PER_PERSON = 10;

/** A recording made by the album owner (their own telling). */
export function isOwnRecording(recording: Pick<RecordingWithUrl, "added_by">, ownerId: string): boolean {
  return recording.added_by === ownerId;
}

/** The owner's own recordings, for the play button beside the story. */
export function ownerRecordings<R extends Pick<RecordingWithUrl, "added_by">>(
  entry: { user_id: string; recordings: R[] },
): R[] {
  return entry.recordings.filter((r) => isOwnRecording(r, entry.user_id));
}

/** Relatives' memories, oldest first, for the "Family memories" section. */
export function familyMemories<R extends Pick<RecordingWithUrl, "added_by">>(
  entry: { user_id: string; recordings: R[] },
): R[] {
  return entry.recordings.filter((r) => !isOwnRecording(r, entry.user_id));
}

/** Trims the words; empty means null. */
export function cleanTranscript(text: string | null | undefined): string | null {
  const trimmed = (text ?? "").trim();
  return trimmed ? trimmed : null;
}

/** Returns an error message for the user, or null if the words are fine. */
export function validateTranscript(text: string | null): string | null {
  if (text && text.length > MAX_MEMORY_TRANSCRIPT_LENGTH) {
    return `Keep each memory under ${MAX_MEMORY_TRANSCRIPT_LENGTH} characters.`;
  }
  return null;
}

/** A recorded memory waiting to be saved: the take and its (edited) words. */
export type NewMemory = NewTake & { transcript: string };

/**
 * Saves a relative's memories on an heirloom of an album shared with them:
 * uploads the takes into the heirloom's folder of the owner's album, then
 * links them. If linking fails, the uploads are removed again. Throws an
 * Error with a message that is safe to show the user.
 */
export async function addFamilyMemories(
  client: AppSupabaseClient,
  params: { ownerId: string; entryId: string; memories: NewMemory[]; firstPosition: number },
): Promise<void> {
  if (params.memories.length === 0) {
    return;
  }
  const transcripts = params.memories.map((memory) => cleanTranscript(memory.transcript));
  for (const transcript of transcripts) {
    const invalid = validateTranscript(transcript);
    if (invalid) {
      throw new Error(invalid);
    }
  }
  const uploaded = await uploadTakes(client, {
    userId: params.ownerId, // the owner's folder: <owner_id>/<entry_id>/<file>
    entryId: params.entryId,
    takes: params.memories,
    firstPosition: params.firstPosition,
  });
  const { error } = await client.from("entry_recordings").insert(
    uploaded.map((recording, index) => ({
      ...recording,
      entry_id: params.entryId,
      user_id: params.ownerId,
      transcript: transcripts[index] ?? null,
    })),
  );
  if (error) {
    await removeUploadedTakes(client, uploaded);
    throw new Error(
      error.message.includes("up to 10 memories")
        ? `You can add up to ${MAX_MEMORIES_PER_PERSON} memories to one heirloom.`
        : `Saving your memory failed: ${error.message}`,
    );
  }
}
