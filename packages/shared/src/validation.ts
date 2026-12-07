import type { NewEntry } from "./types";

export const MAX_DESCRIPTION_LENGTH = 2000;

/** Returns an error message for the user, or null if the description is valid. */
export function validateDescription(description: string): string | null {
  const trimmed = description.trim();
  if (!trimmed) {
    return "Add a description.";
  }
  if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
    return `Keep the description under ${MAX_DESCRIPTION_LENGTH} characters.`;
  }
  return null;
}

/** Returns an error message for the user, or null if the entry is valid. */
export function validateNewEntry(entry: NewEntry): string | null {
  const invalidDescription = validateDescription(entry.description);
  if (invalidDescription) {
    return invalidDescription;
  }
  if (!entry.image_path) {
    return "Add a photo.";
  }
  return null;
}
