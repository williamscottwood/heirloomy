/**
 * Extra photos of an entry (a maker's mark, the back of a frame...), shown
 * under the main photo. Shared by the app and the website. Files go in the
 * private photo bucket under <user_id>/<entry_id>/; rows in entry_photos.
 */
import type { AppSupabaseClient } from "./client";
import { PHOTO_BUCKET, extraPhotoPath, newPhotoFilename } from "./constants";
import type { EntryPhoto } from "./types";

/** The database refuses more than this many extra photos per entry. */
export const MAX_EXTRA_PHOTOS = 8;
export const MAX_CAPTION_LENGTH = 80;

/** A saved extra photo with a short-lived signed URL. */
export type ExtraPhotoWithUrl = Pick<EntryPhoto, "id" | "image_path" | "caption" | "position"> & {
  url: string | null;
};

/** An extra photo waiting to be saved: already a shrunk JPEG. */
export type NewExtraPhoto = { photo: ArrayBuffer | Blob; caption: string | null };

/** Trims a caption; empty means null. */
export function cleanCaption(caption: string | null | undefined): string | null {
  const trimmed = (caption ?? "").trim();
  return trimmed ? trimmed : null;
}

/** Returns an error message for the user, or null if the caption is fine. */
export function validateCaption(caption: string | null): string | null {
  return caption && caption.length > MAX_CAPTION_LENGTH
    ? `Keep each photo caption under ${MAX_CAPTION_LENGTH} characters.`
    : null;
}

/** The position for the next extra photo added to an entry. */
export function nextPhotoPosition(photos: Pick<EntryPhoto, "position">[]): number {
  return Math.max(-1, ...photos.map((p) => p.position)) + 1;
}

/**
 * Uploads extra photos and links them to an entry, numbered from
 * `firstPosition`. All or nothing: if any step fails, the files uploaded so
 * far are removed again and no rows are added. Returns the uploaded paths
 * (so a caller can remove them if a later step of its own fails). Throws an
 * Error with a message that is safe to show the user.
 */
export async function addExtraPhotos(
  client: AppSupabaseClient,
  params: { userId: string; entryId: string; photos: NewExtraPhoto[]; firstPosition: number },
): Promise<string[]> {
  if (params.photos.length === 0) {
    return [];
  }
  const rows = params.photos.map((photo, index) => ({
    entry_id: params.entryId,
    image_path: extraPhotoPath(params.userId, params.entryId, newPhotoFilename()),
    caption: cleanCaption(photo.caption),
    position: params.firstPosition + index,
  }));
  for (const row of rows) {
    const invalid = validateCaption(row.caption);
    if (invalid) throw new Error(invalid);
  }

  const bucket = client.storage.from(PHOTO_BUCKET);
  const uploaded: string[] = [];
  try {
    for (const [index, row] of rows.entries()) {
      const { error } = await bucket.upload(row.image_path, params.photos[index]!.photo, { contentType: "image/jpeg" });
      if (error) {
        throw new Error(`Photo upload failed: ${error.message}`);
      }
      uploaded.push(row.image_path);
    }
    // One insert for all rows: the database adds all of them or none.
    const { error } = await client.from("entry_photos").insert(rows);
    if (error) {
      throw new Error(
        error.message.includes("at most")
          ? `An heirloom can have at most ${MAX_EXTRA_PHOTOS} extra photos.`
          : `Saving the photos failed: ${error.message}`,
      );
    }
  } catch (error) {
    if (uploaded.length > 0) await bucket.remove(uploaded);
    throw error;
  }
  return uploaded;
}

/**
 * Saves changed captions of extra photos (empty means none). Throws an Error
 * with a message that is safe to show the user.
 */
export async function updatePhotoCaptions(
  client: AppSupabaseClient,
  changes: { id: string; caption: string | null }[],
): Promise<void> {
  for (const change of changes) {
    const caption = cleanCaption(change.caption);
    const invalid = validateCaption(caption);
    if (invalid) throw new Error(invalid);
    const { error } = await client.from("entry_photos").update({ caption }).eq("id", change.id);
    if (error) {
      throw new Error(`Saving a photo caption failed: ${error.message}`);
    }
  }
}

/**
 * Deletes one extra photo, then its file. The path comes from the deleted
 * row, not the caller; RLS limits this to the user's own photos. Throws an
 * Error with a message that is safe to show the user.
 */
export async function deleteExtraPhoto(client: AppSupabaseClient, photoId: string): Promise<void> {
  const { data, error } = await client.from("entry_photos").delete().eq("id", photoId).select("image_path");
  if (error) {
    throw new Error(`Removing the photo failed: ${error.message}`);
  }
  const deleted: Pick<EntryPhoto, "image_path">[] = data ?? [];
  if (deleted.length > 0) {
    // Best effort: the photo is already gone from the entry.
    await client.storage.from(PHOTO_BUCKET).remove(deleted.map((row) => row.image_path));
  }
}
