"use server";

import {
  addRecordings,
  deleteEntry,
  deleteRecording,
  isValidImportance,
  cleanSpeaker,
  parseEntryInfo,
  parseWish,
  saveWish,
  setRecordingSpeaker,
  updateEntryDetails,
  validateSpeaker,
  type NewRecording,
} from "@app/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type EntryFormState = { message: string | null };

// Server Actions are public endpoints: each one checks the session itself
// (getCurrentUser redirects to /login), and RLS limits changes to the
// signed-in user's own rows.

/** Checks the shape of recordings sent from the browser (never trust it). */
function parseRecordings(value: unknown, folder: string): NewRecording[] | null {
  if (!Array.isArray(value)) return null;
  const recordings: NewRecording[] = [];
  for (const item of value as unknown[]) {
    if (!item || typeof item !== "object") return null;
    const { audio_path, duration_ms, position, speaker } = item as Record<string, unknown>;
    if (speaker !== undefined && speaker !== null && typeof speaker !== "string") return null;
    const name = cleanSpeaker(speaker);
    if (validateSpeaker(name)) return null;
    if (
      typeof audio_path !== "string" ||
      !audio_path.startsWith(folder) ||
      audio_path.includes("..") ||
      !Number.isInteger(duration_ms) ||
      !Number.isInteger(position) ||
      (duration_ms as number) < 0 ||
      (position as number) < 0
    ) {
      return null;
    }
    recordings.push({ audio_path, duration_ms: duration_ms as number, position: position as number, speaker: name });
  }
  return recordings;
}

/**
 * Saves the description, importance, title, details and wish, and links any new recordings, which the browser has
 * already uploaded to the user's own folder (RLS checks that too). The
 * description goes first: if linking then fails, the browser removes the
 * uploads and Save can simply be pressed again.
 */
export async function saveEntryEdits(
  id: string,
  edits: { description: unknown; importance: unknown; info: unknown; wish: unknown },
  newRecordings: unknown,
  returnTo?: unknown,
): Promise<EntryFormState> {
  const user = await getCurrentUser();
  const recordings = parseRecordings(newRecordings, `${user.id}/${id}/`);
  if (!recordings) {
    return { message: "Those recordings couldn't be saved. Refresh the page and try again." };
  }
  const supabase = await createClient();
  try {
    // Everything from the browser is checked here; lengths are checked by updateEntryDetails.
    const { description, importance } = edits ?? {};
    const info = parseEntryInfo(edits?.info);
    const wish = parseWish(edits?.wish);
    if (typeof description !== "string" || !info || wish === undefined) {
      throw new Error("That couldn't be saved. Refresh the page and try again.");
    }
    if (!isValidImportance(importance)) {
      throw new Error("Choose an importance from 1 to 10.");
    }
    await updateEntryDetails(supabase, id, { description, importance, ...info });
    await saveWish(supabase, id, wish);
    await addRecordings(supabase, id, recordings);
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Saving failed. Try again." };
  }
  revalidatePath("/");
  revalidatePath(`/entries/${id}`);
  revalidatePath(`/entries/${id}/edit`);
  revalidatePath("/three-for-free");
  // Back to the item's view page, which now shows the changes, or to the
  // challenge page when editing started there.
  redirect(returnTo === "challenge" ? "/three-for-free" : `/entries/${id}`);
}

export async function removeEntry(id: string, _prev: EntryFormState): Promise<EntryFormState> {
  await getCurrentUser();
  const supabase = await createClient();
  try {
    await deleteEntry(supabase, id);
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Deleting failed. Try again." };
  }
  revalidatePath("/");
  redirect("/");
}

export async function removeRecording(
  entryId: string,
  recordingId: string,
  _prev: EntryFormState,
): Promise<EntryFormState> {
  await getCurrentUser();
  const supabase = await createClient();
  try {
    await deleteRecording(supabase, recordingId);
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Deleting failed. Try again." };
  }
  revalidatePath(`/entries/${entryId}`);
  revalidatePath(`/entries/${entryId}/edit`);
  revalidatePath("/");
  return { message: null };
}

/** Sets or clears who is telling a saved recording (Edit page). */
export async function renameRecordingSpeaker(
  entryId: string,
  recordingId: string,
  name: unknown,
): Promise<EntryFormState> {
  await getCurrentUser();
  if (name !== null && typeof name !== "string") {
    return { message: "That name couldn't be saved." };
  }
  const supabase = await createClient();
  try {
    await setRecordingSpeaker(supabase, recordingId, name);
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Saving the name failed. Try again." };
  }
  revalidatePath(`/entries/${entryId}`);
  revalidatePath(`/entries/${entryId}/edit`);
  return { message: null };
}
