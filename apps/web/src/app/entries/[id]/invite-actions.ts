"use server";

import { previewHeirloomEmail, sendHeirloomEmail, stopSharingEntry } from "@app/shared";
import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import type { EmailResult } from "../../email-steps";

// Each action checks the session first. The send-invite function checks the
// rest (whose heirloom it is, the names, the limits); RLS guards deleting.

/** Shows (preview) or sends the "Let them know" email. */
export async function emailHeirloom(
  email: { entryId: unknown; email: unknown; ownerName: unknown; recipientName: unknown },
  preview: unknown,
): Promise<EmailResult> {
  await getCurrentUser();
  const { entryId, email: to, ownerName, recipientName } = email ?? {};
  if (
    typeof entryId !== "string" ||
    typeof to !== "string" ||
    typeof ownerName !== "string" ||
    typeof recipientName !== "string" ||
    typeof preview !== "boolean"
  ) {
    return { message: "Refresh the page and try again." };
  }
  const details = { entryId, email: to, ownerName, recipientName };
  try {
    const supabase = await createClient();
    if (preview) {
      return await previewHeirloomEmail(supabase, details);
    }
    await sendHeirloomEmail(supabase, details);
    revalidatePath(`/entries/${entryId}`);
    return { subject: "", text: "" };
  } catch (error) {
    return { message: error instanceof Error ? error.message : "The email couldn't be sent. Try again." };
  }
}

/** The person can no longer see the heirloom; an unopened link stops working. */
export async function stopSharingHeirloom(inviteId: unknown, entryId: unknown): Promise<void> {
  await getCurrentUser();
  if (typeof inviteId === "string") {
    // A failure leaves it listed, which the page shows.
    await stopSharingEntry(await createClient(), inviteId).catch(() => undefined);
  }
  if (typeof entryId === "string") {
    revalidatePath(`/entries/${entryId}`);
  }
}
