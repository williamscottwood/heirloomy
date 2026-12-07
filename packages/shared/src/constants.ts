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

/** How long signed photo URLs stay valid, in seconds. */
export const SIGNED_URL_TTL_SECONDS = 600;
