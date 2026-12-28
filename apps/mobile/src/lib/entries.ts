import {
  addExtraPhotos,
  addFamilyMemories,
  addTakesToEntry,
  cancelInvite,
  countEntries,
  createInvite,
  lastOwnerName,
  listAlbumMembers,
  listFamilyAlbums,
  listSharedHeirlooms,
  previewAlbumEmail,
  previewHeirloomEmail,
  sendAlbumEmail,
  sendHeirloomEmail,
  stopSharingEntry,
  listOpenInvites,
  removeAlbumMember,
  type AlbumEmail,
  type AlbumInvite,
  type EmailPreview,
  type EntryInvite,
  type HeirloomEmail,
  type SharedHeirloom,
  type AlbumMember,
  createEntry,
  deleteEntry,
  deleteExtraPhoto,
  deleteRecording,
  getChallenge,
  getEntryInvite,
  getEntryWithPhoto,
  pickForChallenge,
  removeChallengePick,
  listEntriesWithPhotos,
  listSpeakers,
  saveWish,
  setRecordingSpeaker,
  updateEntryDetails,
  updatePhotoCaptions,
  validateDescription,
  type ChallengeProgress,
  type ChallengeSlot,
  type EntryInfo,
  type EntrySort,
  type EntrySource,
  type EntryWithPhoto,
  type ImportanceFilter,
  type Wish,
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

/** An extra photo picked on a screen, waiting to be saved: a local file and a caption. */
export type PickedPhoto = { uri: string; caption: string };

/** Shrinks picked photos to JPEGs ready to upload. */
async function toExtraPhotos(photos: PickedPhoto[]) {
  return Promise.all(
    photos.map(async (photo) => ({
      photo: await new File(await toUploadableJpeg(photo.uri)).arrayBuffer(),
      caption: photo.caption,
    })),
  );
}

/** One voice take kept on the New entry screen, waiting to be saved. */
/** `uri` is a temporary local copy, for playback before saving. */
export type RecordedClip = { audio: ArrayBuffer; durationMs: number; uri: string; speaker: string | null };

/** The app records AAC in .m4a files. */
function toTakes(clips: RecordedClip[]): NewTake[] {
  return clips.map((clip) => ({
    audio: clip.audio,
    durationMs: clip.durationMs,
    contentType: "audio/mp4",
    speaker: clip.speaker,
  }));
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
  extraPhotos: PickedPhoto[];
  wish: Wish | null;
}): Promise<string> {
  // Check the text before the slow photo conversion.
  const invalid = validateDescription(params.description);
  if (invalid) {
    throw new Error(invalid);
  }
  const jpegUri = await toUploadableJpeg(params.photoUri);
  const photo = await new File(jpegUri).arrayBuffer();
  const extraPhotos = await toExtraPhotos(params.extraPhotos);
  return createEntry(supabase, {
    userId: params.userId,
    photo,
    description: params.description,
    source: params.source,
    importance: params.importance,
    info: params.info,
    takes: toTakes(params.clips),
    extraPhotos,
    wish: params.wish,
  });
}

/**
 * Saves a relative's memories on an heirloom of an album shared with them:
 * each clip with its (checked) words, in the owner's folder. Throws an Error
 * with a message that is safe to show the user.
 */
export function saveFamilyMemories(params: {
  ownerId: string;
  entryId: string;
  clips: RecordedClip[];
  texts: string[];
  firstPosition: number;
}): Promise<void> {
  return addFamilyMemories(supabase, {
    ownerId: params.ownerId,
    entryId: params.entryId,
    firstPosition: params.firstPosition,
    memories: toTakes(params.clips).map((take, index) => ({ ...take, transcript: params.texts[index] ?? "" })),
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
export function listEntries(options: {
  /** Whose album: the user's own id, or a family album's owner. */
  ownerId: string;
  search?: string;
  sort?: EntrySort;
  filter?: ImportanceFilter;
}): Promise<EntryWithPhoto[]> {
  return listEntriesWithPhotos(supabase, options);
}

/** The Three for Free picks and progress; with `photos`, signed photo URLs too. */
export function loadChallenge(options: { photos?: boolean } = {}): Promise<ChallengeProgress> {
  return getChallenge(supabase, options);
}

/** Puts an heirloom in a Three for Free slot (moving it if it was in another). */
export function chooseForChallenge(params: { userId: string; slot: ChallengeSlot; entryId: string }): Promise<void> {
  return pickForChallenge(supabase, params);
}

/** Empties a Three for Free slot; the heirloom stays in the album. */
export function emptyChallengeSlot(slot: ChallengeSlot): Promise<void> {
  return removeChallengePick(supabase, slot);
}

// ---------------------------------------------------------------------------
// Family sharing (view-only): see packages/shared/src/sharing.ts.
// ---------------------------------------------------------------------------

/** Makes an invite link for the signed-in user's album. */
export function makeInvite(names: { ownerName: string; inviteeName: string | null }): Promise<AlbumInvite> {
  return createInvite(supabase, names);
}

/** Invites not used yet, newest first. */
export function openInvites(ownerId: string): Promise<AlbumInvite[]> {
  return listOpenInvites(supabase, ownerId);
}

/** The name used on the latest invite, to fill in next time. */
export function savedOwnerName(ownerId: string): Promise<string | null> {
  return lastOwnerName(supabase, ownerId);
}

/** Cancels an invite; the link stops working. */
export function cancelAlbumInvite(inviteId: string): Promise<void> {
  return cancelInvite(supabase, inviteId);
}

/** People who can view this owner's album. */
export function familyMembers(ownerId: string): Promise<AlbumMember[]> {
  return listAlbumMembers(supabase, ownerId);
}

/** Albums shared with this user. */
export function familyAlbums(memberId: string): Promise<AlbumMember[]> {
  return listFamilyAlbums(supabase, memberId);
}

/** Ends a membership: the owner removing someone, or a member leaving. */
export function endMembership(membership: { ownerId: string; memberId: string }): Promise<void> {
  return removeAlbumMember(supabase, membership);
}

// ---------------------------------------------------------------------------
// Invitation emails: see packages/shared/src/entry-invites.ts.
// ---------------------------------------------------------------------------

/** Who one of the user's heirlooms is shared with by "Let them know", or null. */
export function heirloomInvite(entryId: string): Promise<EntryInvite | null> {
  return getEntryInvite(supabase, entryId);
}

/** Ends that person's access. */
export function stopSharingHeirloom(inviteId: string): Promise<void> {
  return stopSharingEntry(supabase, inviteId);
}

/** The "Let them know" email as it would be sent; sends nothing. */
export function heirloomEmailPreview(email: HeirloomEmail): Promise<EmailPreview> {
  return previewHeirloomEmail(supabase, email);
}

export function emailHeirloom(email: HeirloomEmail): Promise<void> {
  return sendHeirloomEmail(supabase, email);
}

/** The album invite email as it would be sent; sends nothing. */
export function albumEmailPreview(email: AlbumEmail): Promise<EmailPreview> {
  return previewAlbumEmail(supabase, email);
}

export function emailAlbumInvite(email: AlbumEmail): Promise<void> {
  return sendAlbumEmail(supabase, email);
}

/** Heirlooms people have shared with this user one by one. */
export function sharedHeirlooms(): Promise<SharedHeirloom[]> {
  return listSharedHeirlooms(supabase);
}

/** How many entries are in an album in total, whatever is showing. */
export function countAllEntries(ownerId: string): Promise<number> {
  return countEntries(supabase, ownerId);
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

/**
 * Shrinks and saves extra photos for an existing entry, after the ones it
 * already has. All or nothing. Throws an Error with a message that is safe
 * to show the user.
 */
export async function addPhotosToEntry(params: {
  userId: string;
  entryId: string;
  photos: PickedPhoto[];
  firstPosition: number;
}): Promise<void> {
  if (params.photos.length === 0) return;
  await addExtraPhotos(supabase, {
    userId: params.userId,
    entryId: params.entryId,
    photos: await toExtraPhotos(params.photos),
    firstPosition: params.firstPosition,
  });
}

/** Saves changed captions of saved extra photos. */
export function savePhotoCaptions(changes: { id: string; caption: string | null }[]): Promise<void> {
  return updatePhotoCaptions(supabase, changes);
}

/** Saves an entry's keepsake wish, or removes it (null). */
export function saveEntryWish(entryId: string, wish: Wish | null): Promise<void> {
  return saveWish(supabase, entryId, wish);
}

/** Names given to recordings before, most recent first (quick choices). */
export function knownSpeakers(): Promise<string[]> {
  return listSpeakers(supabase);
}

/** Sets or clears who is telling a saved recording. */
export function renameRecording(recordingId: string, name: string | null): Promise<void> {
  return setRecordingSpeaker(supabase, recordingId, name);
}

/** Removes one extra photo and its file. */
export function removeExtraPhoto(photoId: string): Promise<void> {
  return deleteExtraPhoto(supabase, photoId);
}

/** Deletes the entry, its photos and its recordings. */
export function removeEntry(id: string): Promise<void> {
  return deleteEntry(supabase, id);
}

/** Deletes one voice recording and its audio file. */
export function removeRecording(recordingId: string): Promise<void> {
  return deleteRecording(supabase, recordingId);
}
