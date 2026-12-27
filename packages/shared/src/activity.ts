import type { AppSupabaseClient } from "./client";

/**
 * Notes that the signed-in user was here today (one row per person, day and
 * place; nothing about what they did), for the admin page's active-user
 * figures. Never throws: a failure must not get in anyone's way.
 * Returns whether it was recorded.
 */
export async function recordActivity(client: AppSupabaseClient, source: "web" | "app"): Promise<boolean> {
  try {
    const { error } = await client.rpc("record_activity", { activity_source: source });
    return !error;
  } catch {
    return false;
  }
}
