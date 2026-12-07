"use server";

import { deleteEntry, deleteRecording, updateEntryDescription } from "@app/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type EntryFormState = { message: string | null };

// Server Actions are public endpoints: each one checks the session itself
// (getCurrentUser redirects to /login), and RLS limits changes to the
// signed-in user's own rows.

export async function saveDescription(
  id: string,
  _prev: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  await getCurrentUser();
  const supabase = await createClient();
  try {
    await updateEntryDescription(supabase, id, String(formData.get("description") ?? ""));
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Saving failed. Try again." };
  }
  revalidatePath("/");
  redirect("/");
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
  revalidatePath("/");
  return { message: null };
}
