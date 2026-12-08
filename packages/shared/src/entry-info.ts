/**
 * An entry's optional words besides the description: a short title and
 * three details (who it first belonged to, roughly when, where it came
 * from). Shared so the app and the website label, clean and check them the
 * same way. Empty fields are stored as null, never as "".
 */
import type { EntryInfo } from "./types";

export const MAX_TITLE_LENGTH = 80;
export const MAX_DETAIL_LENGTH = 120;

export type DetailKey = "original_owner" | "era" | "origin";

/** The details, in display order. `label` asks; `short` labels a filled-in value. */
export const DETAIL_FIELDS: { key: DetailKey; label: string; short: string; placeholder: string }[] = [
  { key: "original_owner", label: "Who it first belonged to", short: "First belonged to", placeholder: "e.g. Rose Wood, my grandmother" },
  { key: "era", label: "Roughly when", short: "Roughly when", placeholder: "e.g. the 1940s" },
  { key: "origin", label: "Where it came from", short: "From", placeholder: "e.g. Dublin, Ireland" },
];

export const TITLE_PLACEHOLDER = "e.g. Grandma Rose's teacup";

export const EMPTY_ENTRY_INFO: EntryInfo = { title: null, original_owner: null, era: null, origin: null };

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
}

/** Trims every field and turns empty ones into null. */
export function cleanEntryInfo(info: Partial<Record<keyof EntryInfo, string | null | undefined>>): EntryInfo {
  return {
    title: clean(info.title),
    original_owner: clean(info.original_owner),
    era: clean(info.era),
    origin: clean(info.origin),
  };
}

/** Returns an error message for the user, or null if the (cleaned) info is valid. */
export function validateEntryInfo(info: EntryInfo): string | null {
  if (info.title && info.title.length > MAX_TITLE_LENGTH) {
    return `Keep the title under ${MAX_TITLE_LENGTH} characters.`;
  }
  for (const field of DETAIL_FIELDS) {
    const value = info[field.key];
    if (value && value.length > MAX_DETAIL_LENGTH) {
      return `Keep "${field.label}" under ${MAX_DETAIL_LENGTH} characters.`;
    }
  }
  return null;
}

/**
 * Reads entry info sent from a browser (never trusted): an object whose
 * fields are strings, null or missing. Returns the cleaned info, or null if
 * the shape is wrong. Lengths are checked separately by validateEntryInfo.
 */
export function parseEntryInfo(value: unknown): EntryInfo | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const keys: (keyof EntryInfo)[] = ["title", "original_owner", "era", "origin"];
  for (const key of keys) {
    const field = record[key];
    if (field !== undefined && field !== null && typeof field !== "string") return null;
  }
  return cleanEntryInfo(record as Partial<Record<keyof EntryInfo, string | null>>);
}

/** True if any detail (not the title) is filled in. */
export function hasDetails(info: EntryInfo): boolean {
  return DETAIL_FIELDS.some((field) => !!info[field.key]);
}
