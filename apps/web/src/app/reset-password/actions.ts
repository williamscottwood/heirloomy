"use server";

import { validateNewPassword } from "@app/shared";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { takeNext } from "../forgot-password/after-reset";

export type ResetState = {
  message: string | null;
  /** The link has been used and this browser is signed in: only the password is left. */
  verified: boolean;
  /** The link can't be used; offer a new one. */
  linkFailed: boolean;
};

/** Uses the emailed link, saves the new password and signs out other devices. */
export async function resetPassword(token: unknown, prev: ResetState, formData: FormData): Promise<ResetState> {
  const password = String(formData.get("password") ?? "");
  // Not trusted: without a session, saving the password below just fails.
  const verified = prev?.verified === true;
  const invalid = validateNewPassword(password);
  if (invalid) {
    return { message: invalid, verified, linkFailed: false };
  }

  const supabase = await createClient();
  if (!verified) {
    const { error } =
      typeof token === "string"
        ? await supabase.auth.verifyOtp({ type: "recovery", token_hash: token })
        : { error: { status: 403 } };
    if (error) {
      return error.status && error.status < 500 && error.status !== 429
        ? { message: "This link has expired or has already been used.", verified: false, linkFailed: true }
        : { message: "That didn't work. Wait a minute, then try again.", verified: false, linkFailed: false };
    }
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const message =
      error.code === "same_password"
        ? "That's already your password. Choose a different one."
        : error.code === "weak_password"
          ? "That password is too easy to guess. Choose a longer one."
          : "Your password couldn't be saved. Try again.";
    return { message, verified: true, linkFailed: false };
  }
  // Whoever else was signed in no longer is; a failure doesn't undo the reset.
  await supabase.auth.signOut({ scope: "others" });
  redirect((await takeNext()) ?? "/");
}
