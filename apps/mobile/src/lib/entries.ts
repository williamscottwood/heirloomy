import {
  addTakesToEntry,
  countEntries,
  createEntry,
  deleteEntry,
  deleteRecording,
  getEntryWithPhoto,
  listEntriesWithPhotos,
  updateEntryDetails,
  validateDescription,
  type EntryInfo,
  type EntrySort,
  type EntrySource,
  type EntryWithPhoto,
  type ImportanceFilter,
  type NewTake,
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

/** The app records AAC in .m4a files. */
function toTakes(clips: RecordedClip[]): NewTake[] {
  return clips.map((clip) => ({ audio: clip.audio, durationMs: clip.durationMs, contentType: "audio/mp4" }));
}

/**
 * Shrinks the photo, then saves the entry with its recordings (shared with
 * the website: nothing is left half-saved if a step fails). Throws an Error
 * with a message that is safe to show the user.
 */
export async function saveEntry(params: {
  userId: string;
  photoUri: string;
  description: string;
  source: EntrySource;
  importance: number | null;
  info: EntryInfo;
  clips: RecordedClip[];
}): Promise<void> {
  // Check the text before the slow photo conversion.
  const invalid = validateDescription(params.description);
  if (invalid) {
    throw new Error(invalid);
  }
  const jpegUri = await toUploadableJpeg(params.photoUri);
  const photo = await new File(jpegUri).arrayBuffer();
  await createEntry(supabase, {
    userId: params.userId,
    photo,
    description: params.description,
    source: params.source,
    importance: params.importance,
    info: params.info,
    takes: toTakes(params.clips),
  });
}

/**
 * Uploads voice takes and links them to an existing entry, after any
 * recordings it already has. Throws an Error with a message that is safe to
 * show the user.
 */
export function addClipsToEntry(params: {
  userId: string;
  entryId: string;
  clips: RecordedClip[];
  firstPosition: number;
}): Promise<void> {
  return addTakesToEntry(supabase, {
    userId: params.userId,
    entryId: params.entryId,
    takes: toTakes(params.clips),
    firstPosition: params.firstPosition,
  });
}

export type { EntryWithPhoto } from "@app/shared";

/** The signed-in user's entries with signed photo URLs, optionally filtered by a search (shared with the web app). */
export function listEntries(
  options: { search?: string; sort?: EntrySort; filter?: ImportanceFilter } = {},
): Promise<EntryWithPhoto[]> {
  return listEntriesWithPhotos(supabase, options);
}

/** How many entries the user has saved in total, whatever is showing. */
export function countAllEntries(): Promise<number> {
  return countEntries(supabase);
}

/** One entry with a signed photo URL, or null if it no longer exists. */
export function getEntry(id: string): Promise<EntryWithPhoto | null> {
  return getEntryWithPhoto(supabase, id);
}

/** Saves an edited description, importance (null = not rated), title and details. */
export function updateEntry(
  id: string,
  details: { description: string; importance: number | null } & EntryInfo,
): Promise<void> {
  return updateEntryDetails(supabase, id, details);
}

/** Deletes the entry, its photo and its recordings. */
export function removeEntry(id: string): Promise<void> {
  return deleteEntry(supabase, id);
}

/** Deletes one voice recording and its audio file. */
export function removeRecording(recordingId: string): Promise<void> {
  return deleteRecording(supabase, recordingId);
}
