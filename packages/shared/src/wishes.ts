/**
 * Keepsake wishes: what should happen to an heirloom one day, and who should
 * have it. At most one per entry, in entry_wishes; only the owner changes it,
 * and family members of a shared album see it only when `family_can_see` is
 * on (RLS). Shared by the app and the website.
 */
import type { AppSupabaseClient } from "./client";

export type WishAction = "pass_on" | "keep_in_family" | "donate" | "other";

/** The choices, in order, as shown on the New and Edit screens. */
export const WISH_ACTIONS: { value: WishAction; label: string }[] = [
  { value: "pass_on", label: "Pass it on to someone" },
  { value: "keep_in_family", label: "Keep it in the family" },
  { value: "donate", label: "Donate it" },
  { value: "other", label: "Something else" },
];

export const MAX_RECIPIENT_LENGTH = 120;
export const MAX_WISH_NOTE_LENGTH = 500;

/** A wish as the screens edit it and the database stores it. */
export type Wish = {
  action: WishAction;
  recipient: string | null;
  note: string | null;
  /** Relatives the album is shared with may see it (off by default). */
  family_can_see: boolean;
};

/** A new wish with the chosen action and nothing else filled in. */
export function newWish(action: WishAction): Wish {
  return { action, recipient: null, note: null, family_can_see: false };
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed ? trimmed : null;
}

export function isWishAction(value: unknown): value is WishAction {
  return WISH_ACTIONS.some((choice) => choice.value === value);
}

/** Trims the text fields; empty means null. */
export function cleanWish(wish: Wish): Wish {
  return {
    action: wish.action,
    recipient: clean(wish.recipient),
    note: clean(wish.note),
    family_can_see: wish.family_can_see === true,
  };
}

/** Returns an error message for the user, or null if the wish is fine. */
export function validateWish(wish: Wish): string | null {
  if (!isWishAction(wish.action)) {
    return "Choose what should happen to it.";
  }
  if (wish.recipient && wish.recipient.length > MAX_RECIPIENT_LENGTH) {
    return `Keep the name under ${MAX_RECIPIENT_LENGTH} characters.`;
  }
  if (wish.note && wish.note.length > MAX_WISH_NOTE_LENGTH) {
    return `Keep the note under ${MAX_WISH_NOTE_LENGTH} characters.`;
  }
  return null;
}

/**
 * Reads a wish sent from a browser (never trusted): null (no wish) or an
 * object with a known action and string/null text. Returns undefined if the
 * shape is wrong. Lengths are checked by validateWish.
 */
export function parseWish(value: unknown): Wish | null | undefined {
  if (value === null) return null;
  if (!value || typeof value !== "object") return undefined;
  const { action, recipient, note, family_can_see } = value as Record<string, unknown>;
  if (!isWishAction(action)) return undefined;
  for (const field of [recipient, note]) {
    if (field !== undefined && field !== null && typeof field !== "string") return undefined;
  }
  if (family_can_see !== undefined && typeof family_can_see !== "boolean") return undefined;
  return cleanWish({
    action,
    recipient: (recipient as string | null) ?? null,
    note: (note as string | null) ?? null,
    family_can_see: family_can_see === true,
  });
}

/** One line saying the wish, e.g. "Pass it on to Sarah". */
export function describeWish(wish: Wish): string {
  const label = WISH_ACTIONS.find((choice) => choice.value === wish.action)?.label ?? "Something else";
  if (!wish.recipient) {
    return wish.action === "pass_on" ? "Pass it on" : label;
  }
  switch (wish.action) {
    case "pass_on":
      return `Pass it on to ${wish.recipient}`;
    case "keep_in_family":
      return `Keep it in the family, with ${wish.recipient}`;
    case "donate":
      return `Donate it to ${wish.recipient}`;
    default:
      return `${label}: ${wish.recipient}`;
  }
}

/** True if two wishes (or no-wishes) say the same thing once cleaned. */
export function sameWish(a: Wish | null, b: Wish | null): boolean {
  if (!a || !b) return a === b;
  const x = cleanWish(a);
  const y = cleanWish(b);
  return (
    x.action === y.action &&
    x.recipient === y.recipient &&
    x.note === y.note &&
    x.family_can_see === y.family_can_see
  );
}

/**
 * Saves an entry's wish, or removes it when `wish` is null. Throws an Error
 * with a message that is safe to show the user.
 */
export async function saveWish(client: AppSupabaseClient, entryId: string, wish: Wish | null): Promise<void> {
  if (!wish) {
    const { error } = await client.from("entry_wishes").delete().eq("entry_id", entryId);
    if (error) {
      throw new Error(`Removing the wish failed: ${error.message}`);
    }
    return;
  }
  const cleaned = cleanWish(wish);
  const invalid = validateWish(cleaned);
  if (invalid) {
    throw new Error(invalid);
  }
  const { error } = await client
    .from("entry_wishes")
    .upsert({ entry_id: entryId, ...cleaned, updated_at: new Date().toISOString() }, { onConflict: "entry_id" });
  if (error) {
    throw new Error(`Saving the wish failed: ${error.message}`);
  }
}
