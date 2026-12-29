import type { AppSupabaseClient } from "./client";
import {
  AUDIO_BUCKET,
  PHOTO_BUCKET,
  SIGNED_URL_TTL_SECONDS,
  audioPath,
  baseAudioType,
  newAudioFilename,
  newPhotoFilename,
  photoPath,
} from "./constants";
import { cleanEntryInfo, validateEntryInfo } from "./entry-info";
import { addExtraPhotos, type ExtraPhotoWithUrl, type NewExtraPhoto } from "./photos";
import { cleanSpeaker, validateSpeaker } from "./speakers";
import { saveWish, type Wish } from "./wishes";
import type { Entry, EntryInfo, EntryPhoto, EntryRecording, EntrySource, NewEntry, NewRecording } from "./types";
import { DEFAULT_SORT, type EntrySort, type ImportanceFilter } from "./importance";
import { isValidImportance, validateDescription, validateNewEntry } from "./validation";

/** A saved voice recording with a short-lived signed URL for playback. */
export type RecordingWithUrl = Pick<
  EntryRecording,
  "id" | "audio_path" | "duration_ms" | "position" | "speaker" | "added_by" | "transcript" | "created_at"
> & {
  audioUrl: string | null;
};

/**
 * An entry with signed URLs for its photo, its recordings and its extra
 * photos (each in order). `extraPhotos` is only filled in for a single entry
 * (getEntryWithPhoto); album lists leave it empty, as the grid doesn't show them.
 */
export type EntryWithPhoto = Entry & {
  photoUrl: string | null;
  recordings: RecordingWithUrl[];
  extraPhotos: ExtraPhotoWithUrl[];
  /** The keepsake wish; null when there is none, or it isn't shared with the viewer (RLS). */
  wish: Wish | null;
};

type RecordingRow = Omit<RecordingWithUrl, "audioUrl">;
type ExtraPhotoRow = Omit<ExtraPhotoWithUrl, "url">;
// A one-to-one embed (entry_wishes.entry_id is its primary key) comes back
// as one object or null; an array is accepted too, to be safe.
type EntryRow = Entry & {
  entry_recordings: RecordingRow[] | null;
  entry_photos?: ExtraPhotoRow[] | null;
  entry_wishes?: Wish | Wish[] | null;
};

// The entry's columns plus its recordings, fetched in the same request
// (PostgREST follows the entry_recordings.entry_id foreign key).
const ENTRY_SELECT =
  "id, user_id, image_path, description, source, created_at, importance, title, original_owner, era, origin, entry_recordings(id, audio_path, duration_ms, position, speaker, added_by, transcript, created_at), entry_wishes(action, recipient, note, family_can_see)";

/** Signs many paths in one bucket at once; a failure just means no URLs. */
async function signPaths(
  client: AppSupabaseClient,
  bucket: string,
  paths: string[],
): Promise<Map<string, string>> {
  const urlByPath = new Map<string, string>();
  if (paths.length === 0) {
    return urlByPath;
  }
  const { data, error } = await client.storage.from(bucket).createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
  if (!error) {
    for (const item of data) {
      if (item.path && item.signedUrl) {
        urlByPath.set(item.path, item.signedUrl);
      }
    }
  }
  return urlByPath;
}

/** Turns rows into entries with signed photo and audio URLs. */
async function withMedia(client: AppSupabaseClient, rows: EntryRow[]): Promise<EntryWithPhoto[]> {
  const recordingPaths = rows.flatMap((row) => (row.entry_recordings ?? []).map((r) => r.audio_path));
  const extraPaths = rows.flatMap((row) => (row.entry_photos ?? []).map((p) => p.image_path));
  const [photoUrls, audioUrls] = await Promise.all([
    signPaths(client, PHOTO_BUCKET, [...rows.map((row) => row.image_path), ...extraPaths]),
    signPaths(client, AUDIO_BUCKET, recordingPaths),
  ]);
  return rows.map(({ entry_recordings, entry_photos, entry_wishes, ...entry }) => ({
    ...entry,
    photoUrl: photoUrls.get(entry.image_path) ?? null,
    recordings: [...(entry_recordings ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((recording) => ({ ...recording, audioUrl: audioUrls.get(recording.audio_path) ?? null })),
    extraPhotos: [...(entry_photos ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((photo) => ({ ...photo, url: photoUrls.get(photo.image_path) ?? null })),
    wish: (Array.isArray(entry_wishes) ? entry_wishes[0] : entry_wishes) ?? null,
  }));
}

/**
 * One of the signed-in user's entries with signed photo and recording URLs,
 * or null if it doesn't exist (or belongs to someone else: RLS hides other
 * users' rows). Throws an Error with a message that is safe to show the user.
 */
export async function getEntryWithPhoto(
  client: AppSupabaseClient,
  id: string,
): Promise<EntryWithPhoto | null> {
  const { data, error } = await client
    .from("entries")
    .select(`${ENTRY_SELECT}, entry_photos(id, image_path, caption, position)`)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new Error(`Loading the entry failed: ${error.message}`);
  }
  const row: EntryRow | null = data;
  if (!row) {
    return null;
  }
  const [entry] = await withMedia(client, [row]);
  return entry ?? null;
}

/**
 * Changes an entry's description, importance (null = not rated), title and
 * details (empty ones are saved as null). The photo, recordings and
 * `source` stay as they are (an edited voice entry is still "voice").
 * Throws an Error with a message that is safe to show the user.
 */
export async function updateEntryDetails(
  client: AppSupabaseClient,
  id: string,
  details: { description: string; importance: number | null } & EntryInfo,
): Promise<void> {
  const invalid = validateDescription(details.description);
  if (invalid) {
    throw new Error(invalid);
  }
  if (!isValidImportance(details.importance)) {
    throw new Error("Choose an importance from 1 to 10.");
  }
  const info = cleanEntryInfo(details);
  const invalidInfo = validateEntryInfo(info);
  if (invalidInfo) {
    throw new Error(invalidInfo);
  }
  const { data, error } = await client
    .from("entries")
    .update({ description: details.description.trim(), importance: details.importance, ...info })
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
 * Links already-uploaded audio files to an entry. Throws an Error with a
 * message that is safe to show the user.
 */
export async function addRecordings(
  client: AppSupabaseClient,
  entryId: string,
  recordings: NewRecording[],
): Promise<void> {
  if (recordings.length === 0) {
    return;
  }
  const { error } = await client
    .from("entry_recordings")
    .insert(recordings.map((recording) => ({ ...recording, entry_id: entryId })));
  if (error) {
    throw new Error(`Saving the recordings failed: ${error.message}`);
  }
}

/** A recorded voice take waiting to be saved with an entry. */
export type NewTake = {
  audio: ArrayBuffer | Blob;
  durationMs: number;
  /** e.g. "audio/mp4" (the app, most browsers) or "audio/webm;codecs=opus". */
  contentType: string;
  /** Who is telling it, if given when it was recorded. */
  speaker?: string | null;
};

/**
 * Uploads voice takes to the user's private audio folder, numbered from
 * `firstPosition` so they play after any recordings the entry already has.
 * Returns the rows to link with `addRecordings`. If an upload fails, the
 * files uploaded so far are removed again. Throws an Error with a message
 * that is safe to show the user.
 */
export async function uploadTakes(
  client: AppSupabaseClient,
  params: { userId: string; entryId: string; takes: NewTake[]; firstPosition: number },
): Promise<NewRecording[]> {
  const bucket = client.storage.from(AUDIO_BUCKET);
  const recordings: NewRecording[] = [];
  try {
    for (const [index, take] of params.takes.entries()) {
      const position = params.firstPosition + index;
      const audio_path = audioPath(params.userId, params.entryId, newAudioFilename(position, take.contentType));
      const { error } = await bucket.upload(audio_path, take.audio, { contentType: baseAudioType(take.contentType) });
      if (error) {
        throw new Error(`Recording upload failed: ${error.message}`);
      }
      const speaker = cleanSpeaker(take.speaker);
      const invalidSpeaker = validateSpeaker(speaker);
      if (invalidSpeaker) {
        throw new Error(invalidSpeaker);
      }
      recordings.push({ audio_path, duration_ms: Math.round(take.durationMs), position, speaker });
    }
  } catch (error) {
    await removeUploadedTakes(client, recordings);
    throw error;
  }
  return recordings;
}

/** Removes files uploaded by `uploadTakes` (when saving them failed). */
export async function removeUploadedTakes(client: AppSupabaseClient, recordings: NewRecording[]): Promise<void> {
  if (recordings.length > 0) {
    await client.storage.from(AUDIO_BUCKET).remove(recordings.map((r) => r.audio_path));
  }
}

/** The position for the next recording added to an entry. */
export function nextRecordingPosition(recordings: Pick<EntryRecording, "position">[]): number {
  return Math.max(-1, ...recordings.map((r) => r.position)) + 1;
}

/**
 * Deletes one voice recording, then its audio file. The entry, its
 * description and its other recordings stay as they are. The file path comes
 * from the deleted row, not from the caller; RLS limits this to the user's own
 * recordings. Throws an Error with a message that is safe to show the user.
 */
export async function deleteRecording(client: AppSupabaseClient, recordingId: string): Promise<void> {
  const { data, error } = await client
    .from("entry_recordings")
    .delete()
    .eq("id", recordingId)
    .select("audio_path");
  if (error) {
    throw new Error(`Deleting the recording failed: ${error.message}`);
  }
  const deleted: Pick<EntryRecording, "audio_path">[] = data ?? [];
  if (deleted.length === 0) {
    return;
  }
  // Best effort, like deleteEntry: the recording is already gone from the entry.
  await client.storage.from(AUDIO_BUCKET).remove(deleted.map((row) => row.audio_path));
}

/**
 * Deletes an entry, then its photos and recordings. The rows go first (the
 * recording rows are removed with the entry by the database): if removing the
 * files then fails, the cost is unused files in storage rather than an entry
 * pointing at missing ones. File paths come from the rows themselves, not
 * from the caller. Throws an Error with a message that is safe to show the user.
 */
export async function deleteEntry(client: AppSupabaseClient, id: string): Promise<void> {
  // Read the recording paths first: once the entry is deleted they're gone.
  const { data: recordingData, error: recordingError } = await client
    .from("entry_recordings")
    .select("audio_path")
    .eq("entry_id", id);
  if (recordingError) {
    throw new Error(`Deleting the entry failed: ${recordingError.message}`);
  }
  const recordings: Pick<EntryRecording, "audio_path">[] = recordingData ?? [];
  const { data: photoData, error: photoError } = await client
    .from("entry_photos")
    .select("image_path")
    .eq("entry_id", id);
  if (photoError) {
    throw new Error(`Deleting the entry failed: ${photoError.message}`);
  }
  const extraPhotos: Pick<EntryPhoto, "image_path">[] = photoData ?? [];

  const { data, error } = await client.from("entries").delete().eq("id", id).select("image_path");
  if (error) {
    throw new Error(`Deleting the entry failed: ${error.message}`);
  }
  const deleted: Pick<Entry, "image_path">[] = data ?? [];
  if (deleted.length === 0) {
    return;
  }

  // Best effort; the entry is already gone, which is what the user sees.
  await Promise.all([
    client.storage
      .from(PHOTO_BUCKET)
      .remove([...deleted.map((row) => row.image_path), ...extraPhotos.map((row) => row.image_path)]),
    recordings.length > 0
      ? client.storage.from(AUDIO_BUCKET).remove(recordings.map((row) => row.audio_path))
      : Promise.resolve(),
  ]);
}

/**
 * One album's entries (`ownerId`: the user's own, or a family album shared
 * with them), newest first or most important first, each with short-lived signed
 * URLs for its photo and recordings (the buckets are private). RLS only
 * returns albums the user may see. Works with any Supabase client: mobile's, or the web's
 * cookie-based server one.
 *
 * With `search`, only entries whose description matches are returned, via the
 * `search_entries` database function: partial words ("tea" and "cup" both
 * find "teacup"), whole words with endings ignored ("teacups" finds
 * "teacup"), any case, and Google-style "quoted phrases", -exclusions and
 * `or`. Raw user input is safe here: the function never fails on odd syntax.
 *
 * `filter` keeps entries rated 5 and up, 8 and up, or not rated yet. Sorting
 * by importance (the default) puts unrated entries last, newest first within
 * a rating.
 *
 * Throws an Error with a message that is safe to show the user.
 */
export async function listEntriesWithPhotos(
  client: AppSupabaseClient,
  options: { ownerId: string; search?: string; sort?: EntrySort; filter?: ImportanceFilter },
): Promise<EntryWithPhoto[]> {
  const search = options.search?.trim();
  // RLS also lets family members read albums shared with them, so the owner
  // is always named: your own album never mixes in a relative's.
  let query = (
    search ? client.rpc("search_entries", { search }).select(ENTRY_SELECT) : client.from("entries").select(ENTRY_SELECT)
  ).eq("user_id", options.ownerId);
  if (options.filter === "5" || options.filter === "8") {
    query = query.gte("importance", Number(options.filter));
  } else if (options.filter === "unrated") {
    query = query.is("importance", null);
  }
  if ((options.sort ?? DEFAULT_SORT) === "importance") {
    query = query.order("importance", { ascending: false, nullsFirst: false });
  }
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) {
    throw new Error(`Loading entries failed: ${error.message}`);
  }
  // The untyped client can't tell that search_entries returns a set of rows,
  // so its result type also allows a single row.
  const rows: EntryRow[] = Array.isArray(data) ? data : data ? [data] : [];
  return withMedia(client, rows);
}

/**
 * How many entries are in one album (the user's own, or one shared with
 * them), whatever search or filter is showing. Asks only for the count.
 * Throws an Error with a message that is safe to show the user.
 */
export async function countEntries(client: AppSupabaseClient, ownerId: string): Promise<number> {
  const { count, error } = await client
    .from("entries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ownerId);
  if (error) {
    throw new Error(`Counting entries failed: ${error.message}`);
  }
  return count ?? 0;
}

/**
 * Uploads voice takes and links them to an existing entry, numbered from
 * `firstPosition` so they play after any recordings it already has. If
 * anything fails, the files uploaded so far are removed again and nothing is
 * linked. Throws an Error with a message that is safe to show the user.
 */
export async function addTakesToEntry(
  client: AppSupabaseClient,
  params: { userId: string; entryId: string; takes: NewTake[]; firstPosition: number },
): Promise<void> {
  if (params.takes.length === 0) {
    return;
  }
  const recordings = await uploadTakes(client, params);
  try {
    await addRecordings(client, params.entryId, recordings);
  } catch (error) {
    await removeUploadedTakes(client, recordings);
    throw error;
  }
}

/**
 * Creates a new entry: uploads the photo (already a JPEG, shrunk by the
 * caller), inserts the entry row, then uploads and links each voice take.
 * If anything fails partway, everything saved so far is removed again, so
 * there are no half-saved entries or stray files. Used by the app and the
 * website. Returns the new entry's id. Throws an Error with a message that
 * is safe to show the user.
 */
export async function createEntry(
  client: AppSupabaseClient,
  params: {
    userId: string;
    photo: ArrayBuffer | Blob;
    description: string;
    source: EntrySource;
    /** 1 to 10, or null if not rated. */
    importance: number | null;
    /** Title and details; empty ones are saved as null. */
    info: EntryInfo;
    takes: NewTake[];
    /** Extra photos (already shrunk JPEGs), shown under the main one. */
    extraPhotos?: NewExtraPhoto[];
    /** A keepsake wish, if one was set. */
    wish?: Wish | null;
  },
): Promise<string> {
  const path = photoPath(params.userId, newPhotoFilename());
  const entry: NewEntry = {
    image_path: path,
    description: params.description.trim(),
    source: params.source,
    importance: params.importance,
    ...cleanEntryInfo(params.info),
  };
  const invalid = validateNewEntry(entry);
  if (invalid) {
    throw new Error(invalid);
  }

  const bucket = client.storage.from(PHOTO_BUCKET);
  const { error: uploadError } = await bucket.upload(path, params.photo, { contentType: "image/jpeg" });
  if (uploadError) {
    throw new Error(`Photo upload failed: ${uploadError.message}`);
  }

  const { data: inserted, error: insertError } = await client.from("entries").insert(entry).select("id").single();
  const saved: Pick<Entry, "id"> | null = inserted;
  if (insertError || !saved) {
    await bucket.remove([path]);
    throw new Error(`Saving the entry failed: ${insertError?.message ?? "no entry returned"}`);
  }

  let extraPaths: string[] = [];
  try {
    if (params.wish) {
      await saveWish(client, saved.id, params.wish);
    }
    extraPaths = await addExtraPhotos(client, {
      userId: params.userId,
      entryId: saved.id,
      photos: params.extraPhotos ?? [],
      firstPosition: 0,
    });
    await addTakesToEntry(client, { userId: params.userId, entryId: saved.id, takes: params.takes, firstPosition: 0 });
  } catch (error) {
    // Undo the whole save so the user can simply try again. Done directly
    // (not via deleteEntry) so the cleanup can't fail for the same reason the
    // save did. addExtraPhotos and addTakesToEntry have already removed their
    // own uploads if they failed; the extra photos are removed here if the
    // recordings failed after them. Their rows go with the entry.
    await client.from("entries").delete().eq("id", saved.id);
    await bucket.remove([path, ...extraPaths]);
    throw error;
  }
  return saved.id;
}
