"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";

/**
 * Called after the browser has saved a new entry (photo, row, recordings):
 * refreshes the album and goes back to it so the new photo shows at the top.
 */
export async function finishNewEntry(): Promise<void> {
  await getCurrentUser();
  revalidatePath("/");
  redirect("/");
}
