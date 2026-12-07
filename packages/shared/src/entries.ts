import type { AppSupabaseClient } from "./client";
import { PHOTO_BUCKET, SIGNED_URL_TTL_SECONDS } from "./constants";
import type { Entry } from "./types";

export type EntryWithPhoto = Entry & { photoUrl: string | null };

/**
 * The signed-in user's entries, newest first, each with a short-lived signed
 * URL for its photo (the bucket is private). RLS limits rows to the user's own.
 * Works with any Supabase client: mobile's, or the web's cookie-based server one.
 * Throws an Error with a message that is safe to show the user.
 */
export async function listEntriesWithPhotos(client: AppSupabaseClient): Promise<EntryWithPhoto[]> {
  const { data, error } = await client
    .from("entries")
    .select("id, user_id, image_path, description, source, created_at")
    .order("created_at", { ascending: false });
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
