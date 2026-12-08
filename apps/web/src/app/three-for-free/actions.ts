"use server";

import { isChallengeSlot, pickForChallenge, removeChallengePick } from "@app/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Every action checks the session first (getCurrentUser redirects to /login),
// and RLS limits picks to the user's own entries. Arguments come from the
// browser, so they are checked here.

function refresh() {
  revalidatePath("/");
  revalidatePath("/three-for-free");
}

/**
 * Puts an heirloom in a slot and goes back to the challenge page. If that
 * fails, the list is shown again with a message.
 */
export async function chooseForChallenge(slot: unknown, entryId: unknown): Promise<void> {
  const user = await getCurrentUser();
  if (!isChallengeSlot(slot) || typeof entryId !== "string") {
    redirect("/three-for-free");
  }
  let failed = false;
  try {
    await pickForChallenge(await createClient(), { userId: user.id, slot, entryId });
  } catch {
    failed = true;
  }
  if (failed) {
    redirect(`/three-for-free/choose?slot=${slot}&failed=1`);
  }
  refresh();
  redirect("/three-for-free");
}

/**
 * After "Add a new one" saves a new heirloom: puts it in the slot and goes to
 * the challenge page. The heirloom is already saved, so if picking fails it
 * still goes there (the slot just stays empty, to choose it from the list)
 * rather than offering a Save that would make a second copy.
 */
export async function finishChallengeEntry(slot: unknown, entryId: unknown): Promise<void> {
  const user = await getCurrentUser();
  if (isChallengeSlot(slot) && typeof entryId === "string") {
    try {
      await pickForChallenge(await createClient(), { userId: user.id, slot, entryId });
    } catch {
      // See above: the challenge page shows the slot empty.
    }
  }
  refresh();
  redirect("/three-for-free");
}

/** Empties a slot ("Swap"); the heirloom itself stays in the album. */
export async function emptyChallengeSlot(slot: unknown): Promise<void> {
  await getCurrentUser();
  if (isChallengeSlot(slot)) {
    // A failure leaves the slot as it was, which the page shows.
    await removeChallengePick(await createClient(), slot).catch(() => undefined);
  }
  refresh();
}
