/**
 * Importance ratings (1 to 10): how prominent a number looks on the album
 * grids, and the sort / filter choices. Shared so the app and the website
 * agree; each draws the number in its own way.
 */

/** Quiet (1-3), middle (4-7) or treasure (8-10): sets the colours. */
export type ImportanceTier = "quiet" | "middle" | "treasure";

export function importanceTier(importance: number): ImportanceTier {
  if (importance >= 8) return "treasure";
  if (importance >= 4) return "middle";
  return "quiet";
}

/**
 * Font size for the number on a photo, growing a little with each step:
 * 1 -> `smallest`, 10 -> `largest`.
 */
export function importanceFontSize(importance: number, smallest: number, largest: number): number {
  const step = (Math.min(10, Math.max(1, importance)) - 1) / 9;
  return Math.round(smallest + (largest - smallest) * step);
}

export type EntrySort = "newest" | "importance";
export type ImportanceFilter = "all" | "5" | "8" | "unrated";

/** The album opens with the most important entries first. */
export const DEFAULT_SORT: EntrySort = "importance";

/** `short` fits a phone's narrow row of buttons; `label` is the full wording. */
export const SORT_OPTIONS: { value: EntrySort; label: string; short: string }[] = [
  { value: "importance", label: "Most important first", short: "Important" },
  { value: "newest", label: "Newest first", short: "Newest" },
];

export const FILTER_OPTIONS: { value: ImportanceFilter; label: string; short: string }[] = [
  { value: "all", label: "All", short: "All" },
  { value: "5", label: "5 and up", short: "5+" },
  { value: "8", label: "8 and up (treasures)", short: "8+" },
  { value: "unrated", label: "Not rated yet", short: "Unrated" },
];

/** Reads a sort choice from a URL value; anything unknown means the default. */
export function parseSort(value: unknown): EntrySort {
  return value === "newest" || value === "importance" ? value : DEFAULT_SORT;
}

/** Reads a filter choice from a URL value; anything unknown means "all". */
export function parseFilter(value: unknown): ImportanceFilter {
  return value === "5" || value === "8" || value === "unrated" ? value : "all";
}
