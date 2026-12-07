import {
  AUDIO_BUCKET,
  PHOTO_BUCKET,
  addRecordings,
  audioPath,
  deleteEntry,
  deleteRecording,
  getEntryWithPhoto,
  listEntriesWithPhotos,
  newAudioFilename,
  newPhotoFilename,
  photoPath,
  updateEntryDescription,
  validateNewEntry,
  type Entry,
  type EntrySource,
  type EntryWithPhoto,
  type NewEntry,
  type NewRecording,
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

/** One voice take kept on the New entry screen, waiting to be saved. */
/** `uri` is a temporary local copy, for playback before saving. */
export type RecordedClip = { audio: ArrayBuffer; durationMs: number; uri: string };

/**
 * Uploads the photo, inserts the entry row, then uploads each recording and
 * links it to the entry. If anything fails partway, everything saved so far
 * is removed again, so there are no half-saved entries or stray files.
 * Throws an Error with a message that is safe to show the user.
 */
export async function saveEntry(params: {
  userId: string;
  photoUri: string;
  description: string;
  source: EntrySource;
  clips: RecordedClip[];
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

  const { data: inserted, error: insertError } = await supabase
    .from("entries")
    .insert(entry)
    .select("id")
    .single();
  const saved: Pick<Entry, "id"> | null = inserted;
  if (insertError || !saved) {
    await bucket.remove([path]);
    throw new Error(`Saving the entry failed: ${insertError?.message ?? "no entry returned"}`);
  }

  if (params.clips.length === 0) {
    return;
  }
  const audioBucket = supabase.storage.from(AUDIO_BUCKET);
  const uploadedAudio: string[] = [];
  try {
    const recordings: NewRecording[] = [];
    for (const [position, clip] of params.clips.entries()) {
      const audio_path = audioPath(params.userId, saved.id, newAudioFilename(position));
      const { error } = await audioBucket.upload(audio_path, clip.audio, { contentType: "audio/mp4" });
      if (error) {
        throw new Error(`Recording upload failed: ${error.message}`);
      }
      uploadedAudio.push(audio_path);
      recordings.push({ audio_path, duration_ms: Math.round(clip.durationMs), position });
    }
    await addRecordings(supabase, saved.id, recordings);
  } catch (error) {
    // Undo the whole save so the user can simply try again. Done directly
    // (not via deleteEntry) so the cleanup can't fail for the same reason the
    // save did. Deleting the entry row also removes any recording rows.
    if (uploadedAudio.length > 0) {
      await audioBucket.remove(uploadedAudio);
    }
    await supabase.from("entries").delete().eq("id", saved.id);
    await bucket.remove([path]);
    throw error;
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

/** Deletes the entry, its photo and its recordings. */
export function removeEntry(id: string): Promise<void> {
  return deleteEntry(supabase, id);
}

/** Deletes one voice recording and its audio file. */
export function removeRecording(recordingId: string): Promise<void> {
  return deleteRecording(supabase, recordingId);
}
