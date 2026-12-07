import {
  PHOTO_BUCKET,
  deleteEntry,
  getEntryWithPhoto,
  listEntriesWithPhotos,
  newPhotoFilename,
  photoPath,
  updateEntryDescription,
  validateNewEntry,
  type EntrySource,
  type EntryWithPhoto,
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
export async function saveEntry(params: {
  userId: string;
  photoUri: string;
  description: string;
  source: EntrySource;
}): Promise<void> {
  const path = photoPath(params.userId, newPhotoFilename());
  const entry: NewEntry = {
    image_path: path,
    description: params.description.trim(),
    source: params.source,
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

export type { EntryWithPhoto } from "@app/shared";

/** The signed-in user's entries with signed photo URLs, optionally filtered by a search (shared with the web app). */
export function listEntries(search?: string): Promise<EntryWithPhoto[]> {
  return listEntriesWithPhotos(supabase, { search });
}

/** One entry with a signed photo URL, or null if it no longer exists. */
export function getEntry(id: string): Promise<EntryWithPhoto | null> {
  return getEntryWithPhoto(supabase, id);
}

export function updateDescription(id: string, description: string): Promise<void> {
  return updateEntryDescription(supabase, id, description);
}

/** Deletes the entry and its photo. */
export function removeEntry(id: string): Promise<void> {
  return deleteEntry(supabase, id);
}
