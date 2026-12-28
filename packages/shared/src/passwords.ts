/**
 * Choosing and resetting passwords. The reset email (its wording is in
 * supabase/templates/recovery.html) links to /reset-password on the website,
 * for app users too.
 */
import type { AppSupabaseClient } from "./client";

/** For new passwords; also set in the Supabase dashboard. Older, shorter ones still work. */
export const MIN_PASSWORD_LENGTH = 8;
/** Supabase ignores anything after 72 bytes. */
const MAX_PASSWORD_BYTES = 72;

/** Never says whether the address has an account. */
export const RESET_SENT_MESSAGE =
  "If there's an account for that address, we've sent it a link to choose a new password. It can take a few minutes. If you can't see it, check your spam folder.";

/** Returns an error message for the user, or null if the new password is fine. */
export function validateNewPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return "That password is too long. Use up to 72 characters.";
  }
  return null;
}

/**
 * Asks Supabase to email a reset link. Throws a safe-to-show Error only when
 * nothing could be sent to anyone; the "too many emails" answer is hidden,
 * because it only ever comes back for addresses that have an account.
 */
export async function requestPasswordReset(client: AppSupabaseClient, email: string): Promise<void> {
  const { error } = await client.auth.resetPasswordForEmail(email.trim());
  if (!error || error.code === "over_email_send_rate_limit") {
    return;
  }
  if (error.code === "over_request_rate_limit") {
    throw new Error("Too many tries. Wait a few minutes, then try again.");
  }
  if (error.code === "email_address_invalid" || error.code === "validation_failed") {
    throw new Error("Check the email address, e.g. rose@example.com.");
  }
  throw new Error("The email couldn't be sent. Try again in a few minutes.");
}
