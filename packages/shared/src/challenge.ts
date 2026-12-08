import type { AppSupabaseClient } from "./client";
import { PHOTO_BUCKET, SIGNED_URL_TTL_SECONDS } from "./constants";

/**
 * The "Three for Free" challenge: pick your three most prized heirlooms,
 * tell why in your own voice, and set a wish for each. Picks are stored in
 * `challenge_picks` (one per slot); progress is worked out from each entry's
 * recordings and wish. Shared so the app and the website say the same.
 */
export const THREE_FOR_FREE = {
  title: "Three for Free",
  teaser: "Join the Three for Free challenge: your three most prized possessions, in your own voice.",
  detailsButton: "Details…",
  start: "Take the challenge",
  continue: "Continue",
  view: "See your three",
  finished: "You’ve done it: all three told and wished for.",
  intro:
    "Which three things would you most want your family to keep, and why? Take the challenge and make sure their stories are never lost.",
  pageIntro: "Pick your three most prized heirlooms. For each, tell why in your own voice and set a wish.",
  steps: [
    "Pick your three most prized possessions (ones you’ve saved, or new ones).",
    "For each one, press Record and tell, in your own voice, why it matters so much to you.",
    "Choose what you would like done with each item: passed to someone by name, kept in the family, or donated.",
    "Coming soon: let the people you have named know.",
  ],
  close: "Close",
} as const;

export const CHALLENGE_SLOTS = [1, 2, 3] as const;
export type ChallengeSlot = (typeof CHALLENGE_SLOTS)[number];

export function isChallengeSlot(value: unknown): value is ChallengeSlot {
  return value === 1 || value === 2 || value === 3;
}

/** Reads a slot from a URL parameter ("1" to "3"); null if it isn't one. */
export function parseChallengeSlot(value: unknown): ChallengeSlot | null {
  const slot = typeof value === "string" ? Number(value) : value;
  return isChallengeSlot(slot) ? slot : null;
}

/** One picked heirloom and how far along it is. */
export type ChallengePick = {
  slot: ChallengeSlot;
  entryId: string;
  title: string | null;
  description: string;
  importance: number | null;
  /** Short-lived signed URL of the main photo (null if not loaded or not signed). */
  photoUrl: string | null;
  /** Has at least one voice recording. A typed story alone doesn't count. */
  toldWhy: boolean;
  hasWish: boolean;
  /** Told why and wish set. */
  done: boolean;
};

export type ChallengeProgress = {
  /** Picks in slot order; empty slots are missing. */
  picks: ChallengePick[];
  /** How many picks are done (0 to 3). */
  doneCount: number;
};

type PickEntry = {
    title: string | null;
    description: string;
    importance: number | null;
    image_path: string;
    user_id: string;
    entry_recordings: { added_by: string }[] | null;
    entry_wishes: { entry_id: string } | { entry_id: string }[] | null;
};
// A many-to-one embed comes back as one object; the untyped client calls it
// an array, so both are accepted.
type PickRow = { slot: number; entry_id: string; entries: PickEntry | PickEntry[] | null };

function one<T>(value: T | T[] | null): T | null {
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

/**
 * The signed-in user's challenge picks and progress (RLS limits it to their
 * own). With `photos`, signs each pick's main photo for display.
 * Throws an Error with a message that is safe to show the user.
 */
export async function getChallenge(
  client: AppSupabaseClient,
  options: { photos?: boolean } = {},
): Promise<ChallengeProgress> {
  const { data, error } = await client
    .from("challenge_picks")
    .select(
      "slot, entry_id, entries(title, description, importance, image_path, user_id, entry_recordings(added_by), entry_wishes(entry_id))",
    )
    .order("slot");
  if (error) {
    throw new Error(`Loading the challenge failed: ${error.message}`);
  }
  const rows: PickRow[] = data ?? [];

  const urlByPath = new Map<string, string>();
  const paths = rows.flatMap((row) => {
    const entry = one(row.entries);
    return entry ? [entry.image_path] : [];
  });
  if (options.photos && paths.length > 0) {
    const { data: signed } = await client.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) urlByPath.set(item.path, item.signedUrl);
    }
  }

  const picks = rows.flatMap((row): ChallengePick[] => {
    const entry = one(row.entries);
    if (!entry || !isChallengeSlot(row.slot)) return [];
    // The owner's own voice: relatives' memories don't count.
    const toldWhy = (entry.entry_recordings ?? []).some((r) => r.added_by === entry.user_id);
    const hasWish = one(entry.entry_wishes) !== null;
    return [
      {
        slot: row.slot,
        entryId: row.entry_id,
        title: entry.title,
        description: entry.description,
        importance: entry.importance,
        photoUrl: urlByPath.get(entry.image_path) ?? null,
        toldWhy,
        hasWish,
        done: toldWhy && hasWish,
      },
    ];
  });
  return { picks, doneCount: picks.filter((pick) => pick.done).length };
}

/**
 * Puts one of the user's entries in a slot, replacing whatever was there.
 * If the entry was already in another slot, it moves (that slot empties).
 * Throws an Error with a message that is safe to show the user.
 */
export async function pickForChallenge(
  client: AppSupabaseClient,
  params: { userId: string; slot: ChallengeSlot; entryId: string },
): Promise<void> {
  const { error: moveError } = await client
    .from("challenge_picks")
    .delete()
    .eq("entry_id", params.entryId)
    .neq("slot", params.slot);
  if (moveError) {
    throw new Error(`Choosing that heirloom failed: ${moveError.message}`);
  }
  const { error } = await client
    .from("challenge_picks")
    .upsert(
      { user_id: params.userId, slot: params.slot, entry_id: params.entryId, created_at: new Date().toISOString() },
      { onConflict: "user_id,slot" },
    );
  if (error) {
    throw new Error(`Choosing that heirloom failed: ${error.message}`);
  }
}

/**
 * Empties a slot. The heirloom itself is untouched.
 * Throws an Error with a message that is safe to show the user.
 */
export async function removeChallengePick(client: AppSupabaseClient, slot: ChallengeSlot): Promise<void> {
  const { error } = await client.from("challenge_picks").delete().eq("slot", slot);
  if (error) {
    throw new Error(`Emptying that slot failed: ${error.message}`);
  }
}

/** The text on each slot's checklist. */
export const CHALLENGE_CHECKS = {
  toldWhy: { done: "Told why in your own voice", todo: "Record why" },
  hasWish: { done: "Wish set", todo: "Add a wish" },
} as const;
