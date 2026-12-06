export type EntrySource = "typed" | "voice";

/** A row in public.entries */
export interface Entry {
  id: string;
  user_id: string;
  image_path: string;
  description: string;
  source: EntrySource;
  created_at: string;
}

/** Fields the client supplies when creating an entry (user_id defaults to auth.uid()) */
export interface NewEntry {
  image_path: string;
  description: string;
  source: EntrySource;
}
