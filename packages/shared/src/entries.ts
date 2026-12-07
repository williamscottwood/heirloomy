import type { AppSupabaseClient } from "./client";
import { PHOTO_BUCKET, SIGNED_URL_TTL_SECONDS } from "./constants";
import type { Entry } from "./types";
import { validateDescription } from "./validation";

export type EntryWithPhoto = Entry & { photoUrl: string | null };

const ENTRY_COLUMNS = "id, user_id, image_path, description, source, created_at";

/**
 * One of the signed-in user's entries with a signed photo URL, or null if it
 * doesn't exist (or belongs to someone else: RLS hides other users' rows).
 * Throws an Error with a message that is safe to show the user.
 */
export async function getEntryWithPhoto(
  client: AppSupabaseClient,
  id: string,
): Promise<EntryWithPhoto | null> {
  const { data, error } = await client
    .from("entries")
    .select(ENTRY_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new Error(`Loading the entry failed: ${error.message}`);
  }
  const entry: Entry | null = data;
  if (!entry) {
    return null;
  }
  const { data: signed } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrl(entry.image_path, SIGNED_URL_TTL_SECONDS);
  return { ...entry, photoUrl: signed?.signedUrl ?? null };
}

/**
 * Changes an entry's description. The photo and `source` stay as they are
 * (an edited voice entry is still "voice"). Throws an Error with a message
 * that is safe to show the user.
 */
export async function updateEntryDescription(
  client: AppSupabaseClient,
  id: string,
  description: string,
): Promise<void> {
  const invalid = validateDescription(description);
  if (invalid) {
    throw new Error(invalid);
  }
  const { data, error } = await client
    .from("entries")
    .update({ description: description.trim() })
    .eq("id", id)
    .select("id");
  if (error) {
    throw new Error(`Saving the entry failed: ${error.message}`);
  }
  const updated: Pick<Entry, "id">[] = data ?? [];
  if (updated.length === 0) {
    throw new Error("That entry no longer exists.");
  }
}

/**
 * Deletes an entry and then its photo. The row goes first: if removing the
 * photo then fails, the cost is an unused file in storage rather than an
 * entry pointing at a missing photo. The photo path comes from the deleted
 * row itself, not from the caller. Throws an Error with a message that is
 * safe to show the user.
 */
export async function deleteEntry(client: AppSupabaseClient, id: string): Promise<void> {
  const { data, error } = await client
    .from("entries")
    .delete()
    .eq("id", id)
    .select("image_path");
  if (error) {
    throw new Error(`Deleting the entry failed: ${error.message}`);
  }
  const deleted: Pick<Entry, "image_path">[] = data ?? [];
  const paths = deleted.map((row) => row.image_path);
  if (paths.length > 0) {
    // Best effort; the entry is already gone, which is what the user sees.
    await client.storage.from(PHOTO_BUCKET).remove(paths);
  }
}

/**
 * The signed-in user's entries, newest first, each with a short-lived signed
 * URL for its photo (the bucket is private). RLS limits rows to the user's own.
 * Works with any Supabase client: mobile's, or the web's cookie-based server one.
 *
 * With `search`, only entries whose description matches are returned. It uses
 * the full-text index (`description_tsv`) in "websearch" mode: whole words,
 * any case, word endings ignored ("teacups" finds "teacup"), and Google-style
 * "quoted phrases", -exclusions and `or`. Raw user input is safe here: this
 * mode never fails on odd syntax.
 *
 * Throws an Error with a message that is safe to show the user.
 */
export async function listEntriesWithPhotos(
  client: AppSupabaseClient,
  options: { search?: string } = {},
): Promise<EntryWithPhoto[]> {
  let query = client.from("entries").select(ENTRY_COLUMNS);
  const search = options.search?.trim();
  if (search) {
    query = query.textSearch("description_tsv", search, { type: "websearch", config: "english" });
  }
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) {
    throw new Error(`Loading entries failed: ${error.message}`);
  }
  const entries: Entry[] = data ?? [];
  if (entries.length === 0) {
    return [];
  }

  const { data: signed, error: signError } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(
      entries.map((entry) => entry.image_path),
      SIGNED_URL_TTL_SECONDS,
    );
  // A signing failure shouldn't hide the entries; they just show no photo.
  const urlByPath = new Map<string, string>();
  if (!signError) {
    for (const item of signed) {
      if (item.path && item.signedUrl) {
        urlByPath.set(item.path, item.signedUrl);
      }
    }
  }

  return entries.map((entry) => ({ ...entry, photoUrl: urlByPath.get(entry.image_path) ?? null }));
}
