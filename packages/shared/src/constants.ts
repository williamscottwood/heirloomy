export const PHOTO_BUCKET = "entry-photos";

/** Storage path convention enforced by RLS: <user_id>/<filename> */
export function photoPath(userId: string, filename: string): string {
  return `${userId}/${filename}`;
}
