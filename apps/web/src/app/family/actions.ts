"use server";

import { acceptInvite, cancelInvite, createInvite, removeAlbumMember } from "@app/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Every action checks the session first (getCurrentUser redirects to /login).
// RLS and the database functions decide what each person may do; arguments
// come from the browser, so they are checked here too.

export type FamilyActionState = { message: string | null };

export type InviteResult = { token: string } | { message: string };

/** Makes an invite link for the signed-in user's album. */
export async function makeInvite(names: { ownerName: unknown; inviteeName: unknown }): Promise<InviteResult> {
  await getCurrentUser();
  const { ownerName, inviteeName } = names ?? {};
  if (typeof ownerName !== "string" || (inviteeName !== null && typeof inviteeName !== "string")) {
    return { message: "That couldn't be saved. Refresh the page and try again." };
  }
  try {
    const invite = await createInvite(await createClient(), { ownerName, inviteeName });
    revalidatePath("/family");
    return { token: invite.token };
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Making the invite failed. Try again." };
  }
}

/** Cancels one of the user's invites; the link stops working. */
export async function cancelAlbumInvite(inviteId: unknown): Promise<void> {
  await getCurrentUser();
  if (typeof inviteId === "string") {
    // A failure leaves it listed, which the page shows.
    await cancelInvite(await createClient(), inviteId).catch(() => undefined);
  }
  revalidatePath("/family");
}

/** The owner stops someone from seeing their album. */
export async function removeFamilyMember(memberId: unknown): Promise<void> {
  const user = await getCurrentUser();
  if (typeof memberId === "string") {
    await removeAlbumMember(await createClient(), { ownerId: user.id, memberId }).catch(() => undefined);
  }
  revalidatePath("/family");
}

/** A relative leaves an album shared with them, then goes to their own. */
export async function leaveFamilyAlbum(ownerId: unknown): Promise<void> {
  const user = await getCurrentUser();
  if (typeof ownerId === "string") {
    await removeAlbumMember(await createClient(), { ownerId, memberId: user.id }).catch(() => undefined);
  }
  revalidatePath("/");
  redirect("/");
}

/** Accepts an invite (from /join/<token>) and opens the album. */
export async function acceptAlbumInvite(token: unknown, _prev: FamilyActionState): Promise<FamilyActionState> {
  await getCurrentUser();
  if (typeof token !== "string") {
    return { message: "This invite link isn't valid. Ask for a new one." };
  }
  let ownerId: string;
  try {
    ownerId = await acceptInvite(await createClient(), token);
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Accepting the invite failed. Try again." };
  }
  revalidatePath("/");
  redirect(`/albums/${ownerId}`);
}
