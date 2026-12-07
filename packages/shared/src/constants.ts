export const PHOTO_BUCKET = "entry-photos";

/** Storage path convention enforced by RLS: <user_id>/<filename> */
export function photoPath(userId: string, filename: string): string {
  return `${userId}/${filename}`;
}

/** A unique-enough JPEG filename for a new photo, e.g. "1765052400000-k3j9x2.jpg". */
export function newPhotoFilename(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${Date.now()}-${random}.jpg`;
}

export const AUDIO_BUCKET = "entry-audio";

/**
 * Storage path for a voice recording: <user_id>/<entry_id>/<filename>.
 * RLS checks the first folder is the user's id.
 */
export function audioPath(userId: string, entryId: string, filename: string): string {
  return `${userId}/${entryId}/${filename}`;
}

/** A unique-enough filename for a recording, e.g. "1-1765052400000-k3j9x2.m4a". */
export function newAudioFilename(position: number): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${position}-${Date.now()}-${random}.m4a`;
}

/** How long signed photo and audio URLs stay valid, in seconds. */
export const SIGNED_URL_TTL_SECONDS = 600;
