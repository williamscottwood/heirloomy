export type EntrySource = "typed" | "voice";

/** A row in public.entries */
export interface Entry {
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
  created_at: string;
}

/** Fields the client supplies when linking an uploaded recording to an entry */
export type NewRecording = Pick<EntryRecording, "audio_path" | "duration_ms" | "position">;

/** Fields the client supplies when creating an entry (user_id defaults to auth.uid()) */
export interface NewEntry {
  image_path: string;
  description: string;
  source: EntrySource;
  importance: number | null;
}
