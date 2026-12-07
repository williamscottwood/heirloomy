import {
  PHOTO_BUCKET,
  SIGNED_URL_TTL_SECONDS,
  newPhotoFilename,
  photoPath,
  validateNewEntry,
  type Entry,
  type NewEntry,
} from "@app/shared";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { supabase } from "./supabase";

const MAX_PHOTO_EDGE_PX = 1600;
const JPEG_QUALITY = 0.7;

/**
 * Shrinks a photo to at most 1600px on its long edge and re-encodes it as
 * JPEG. Keeps uploads well under the bucket's 10 MB limit and converts
 * iPhone HEIC photos to a format browsers can show.
 */
async function toUploadableJpeg(uri: string): Promise<string> {
  const context = ImageManipulator.manipulate(uri, {
    maxWidth: MAX_PHOTO_EDGE_PX,
    maxHeight: MAX_PHOTO_EDGE_PX,
  });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return result.uri;
}

/**
 * Uploads the photo to the private bucket under the user's folder, then
 * inserts the entry row. If the insert fails, the uploaded photo is deleted
 * so no orphaned files are left behind. Throws an Error with a message that
 * is safe to show the user.
 */
export async function saveTypedEntry(params: {
  userId: string;
  photoUri: string;
  description: string;
}): Promise<void> {
  const path = photoPath(params.userId, newPhotoFilename());
  const entry: NewEntry = {
    image_path: path,
    description: params.description.trim(),
    source: "typed",
  };

  const invalid = validateNewEntry(entry);
  if (invalid) {
    throw new Error(invalid);
  }

  const jpegUri = await toUploadableJpeg(params.photoUri);
  const bytes = await new File(jpegUri).arrayBuffer();

  const bucket = supabase.storage.from(PHOTO_BUCKET);
  const { error: uploadError } = await bucket.upload(path, bytes, {
    contentType: "image/jpeg",
  });
  if (uploadError) {
    throw new Error(`Photo upload failed: ${uploadError.message}`);
  }

  const { error: insertError } = await supabase.from("entries").insert(entry);
  if (insertError) {
    await bucket.remove([path]);
    throw new Error(`Saving the entry failed: ${insertError.message}`);
  }
}

export type EntryWithPhoto = Entry & { photoUrl: string | null };

/**
 * The signed-in user's entries, newest first, each with a short-lived signed
 * URL for its photo (the bucket is private). RLS limits rows to the user's own.
 */
export async function listEntries(): Promise<EntryWithPhoto[]> {
  const { data, error } = await supabase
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

  const { data: signed, error: signError } = await supabase.storage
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
