import type { NewEntry } from "./types";

export const MAX_DESCRIPTION_LENGTH = 2000;

/** Returns an error message for the user, or null if the entry is valid. */
export function validateNewEntry(entry: NewEntry): string | null {
  const description = entry.description.trim();
  if (!description) {
    return "Add a description.";
  }
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return `Keep the description under ${MAX_DESCRIPTION_LENGTH} characters.`;
  }
  if (!entry.image_path) {
    return "Add a photo.";
  }
  return null;
}
