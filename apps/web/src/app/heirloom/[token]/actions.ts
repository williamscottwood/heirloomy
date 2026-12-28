"use server";

import { acceptHeirloomInvite } from "@app/shared";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type OpenHeirloomState = { message: string | null };

/** Accepts the emailed link, then opens the heirloom. */
export async function openHeirloom(token: unknown, _prev: OpenHeirloomState): Promise<OpenHeirloomState> {
  await getCurrentUser();
  if (typeof token !== "string") {
    return { message: "This link isn't valid. Ask for a new one." };
  }
  let entryId: string;
  try {
    entryId = await acceptHeirloomInvite(await createClient(), token);
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Opening the link failed. Try again." };
  }
  redirect(`/entries/${entryId}`);
}
