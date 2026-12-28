/**
 * "Delete my account": what will go, in words, and the call that does it
 * (the delete-account Edge Function). Shared by the app and the website.
 */
import { FunctionsHttpError } from "@supabase/supabase-js";

import type { AppSupabaseClient } from "./client";
import { SITE_URL } from "./sharing";

export const PRIVACY_URL = `${SITE_URL}/privacy`;

export type AccountSummary = {
  heirlooms: number;
  photos: number;
  recordings: number;
  /** Relatives' recordings on this person's heirlooms. */
  familyMemories: number;
  /** This person's recordings on relatives' heirlooms. */
  memoriesElsewhere: number;
  peopleLosingAccess: number;
};

/** Throws a safe-to-show Error. */
export async function getAccountSummary(client: AppSupabaseClient): Promise<AccountSummary> {
  const { data, error } = await client.rpc("account_summary").single();
  if (error || !data) {
    throw new Error("Couldn't load what's in your account. Try again in a moment.");
  }
  const row = data as Record<string, number>;
  return {
    heirlooms: Number(row.heirlooms),
    photos: Number(row.photos),
    recordings: Number(row.recordings),
    familyMemories: Number(row.family_memories),
    memoriesElsewhere: Number(row.memories_elsewhere),
    peopleLosingAccess: Number(row.people_losing_access),
  };
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** One line for each kind of thing that will go; kinds they have none of are left out. */
export function describeDeletion(summary: AccountSummary): string[] {
  const lines: string[] = [];
  if (summary.heirlooms > 0) {
    lines.push(
      `${count(summary.heirlooms, "heirloom", "heirlooms")}, with ${summary.heirlooms === 1 ? "its story and wish" : "their stories and wishes"}`,
    );
  }
  if (summary.photos > 0) lines.push(count(summary.photos, "photo", "photos"));
  if (summary.recordings > 0) lines.push(count(summary.recordings, "voice recording", "voice recordings"));
  if (summary.familyMemories > 0) {
    lines.push(`${count(summary.familyMemories, "memory", "memories")} relatives recorded on your heirlooms`);
  }
  if (summary.memoriesElsewhere > 0) {
    lines.push(`${count(summary.memoriesElsewhere, "memory", "memories")} you recorded on other people's heirlooms`);
  }
  if (summary.peopleLosingAccess > 0) {
    lines.push(`${count(summary.peopleLosingAccess, "person", "people")} will no longer see what you shared`);
  }
  lines.push("Your sign-in, invitations and settings");
  return lines;
}

/** Deletes the signed-in user's account for good. Throws a safe-to-show Error. */
export async function deleteAccount(client: AppSupabaseClient, password: string): Promise<void> {
  const { data, error } = await client.functions.invoke<{ deleted: boolean }>("delete-account", {
    body: { password },
  });
  if (!error && data?.deleted) {
    return;
  }
  if (error instanceof FunctionsHttpError) {
    // The function returns { error: "<message for the user>" }.
    const reply: unknown = await error.context.json().catch(() => null);
    if (reply && typeof reply === "object" && "error" in reply && typeof reply.error === "string") {
      throw new Error(reply.error);
    }
  }
  throw new Error("We couldn't tell if that worked. Check your connection, then try again.");
}
