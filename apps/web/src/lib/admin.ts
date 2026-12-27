import { isPlatformAdmin } from "@app/shared";
import { notFound } from "next/navigation";

import { getCurrentUser, type CurrentUser } from "./auth";
import { createClient } from "./supabase/server";

/**
 * Returns the signed-in administrator; anyone else gets "page not found"
 * (or /login when signed out). Call it in every admin page before loading
 * anything. The database functions check again, so this is not the only lock.
 */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!(await isPlatformAdmin(await createClient()))) {
    notFound();
  }
  return user;
}
