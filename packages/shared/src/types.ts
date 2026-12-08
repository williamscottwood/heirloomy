export type EntrySource = "typed" | "voice";

/** An entry's optional words besides the description; null when not filled in. */
export interface EntryInfo {
  /** A short name, e.g. "Grandma Rose's teacup" (up to 80 characters) */
  title: string | null;
  /** Who it first belonged to */
  original_owner: string | null;
  /** Roughly when, in the user's own words, e.g. "the 1940s" */
  era: string | null;
  /** Where it came from */
  origin: string | null;
}

/** A row in public.entries */
export interface Entry extends EntryInfo {
  id: string;
  user_id: string;
  image_path: string;
  description: string;
  source: EntrySource;
  created_at: string;
  /** How important it is to the family: 1 (not important) to 10 (a family treasure); null until rated */
  importance: number | null;
}

/** A row in public.entry_recordings: one voice recording saved with an entry */
export interface EntryRecording {
  id: string;
  entry_id: string;
  user_id: string;
  audio_path: string;
  duration_ms: number;
  /** Playback order within the entry, starting at 0 */
  position: number;
  /** Who is telling the story, e.g. "Aunt Mary"; null if not given */
  speaker: string | null;
  /**
   * Who recorded it: the album owner (same as user_id), or a relative the
   * album is shared with (a "family memory").
   */
  added_by: string;
  /** A family memory's words (the owner's own words go in the description). */
  transcript: string | null;
  created_at: string;
}

/** A row in public.entry_photos: an extra photo of an entry (the main one is entries.image_path) */
export interface EntryPhoto {
  id: string;
  entry_id: string;
  user_id: string;
  /** Path in the private photo bucket: <user_id>/<entry_id>/<file>.jpg */
  image_path: string;
  /** Optional, up to 80 characters, e.g. "Maker's mark on the base" */
  caption: string | null;
  /** Display order within the entry, starting at 0 */
  position: number;
  created_at: string;
}

/** Fields the client supplies when linking an uploaded recording to an entry */
export type NewRecording = Pick<EntryRecording, "audio_path" | "duration_ms" | "position" | "speaker"> & {
  /** Only for family memories. */
  transcript?: string | null;
};

/** Fields the client supplies when creating an entry (user_id defaults to auth.uid()) */
export interface NewEntry extends EntryInfo {
  image_path: string;
  description: string;
  source: EntrySource;
  importance: number | null;
}
