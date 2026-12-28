"use server";

import { stopEmails } from "@app/shared";

import { createClient } from "@/lib/supabase/server";

export type StopState = { done: boolean; message: string | null };

/** No sign-in needed: the token from the email is the proof. */
export async function stopInvitations(token: unknown, _prev: StopState): Promise<StopState> {
  const failed = { done: false, message: "This link isn't valid. Check it was copied in full." };
  if (typeof token !== "string") {
    return failed;
  }
  try {
    return (await stopEmails(await createClient(), token)) ? { done: true, message: null } : failed;
  } catch (error) {
    return { done: false, message: error instanceof Error ? error.message : "That didn't work. Try again." };
  }
}
