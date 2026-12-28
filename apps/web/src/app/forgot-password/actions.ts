"use server";

import { RESET_SENT_MESSAGE, requestPasswordReset } from "@app/shared";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { safeNext } from "../login/next";

import { rememberNext } from "./after-reset";

export type ForgotState = { sent: boolean; message: string | null };

async function send(email: string, next: string | null): Promise<ForgotState> {
  try {
    await requestPasswordReset(await createClient(), email);
  } catch (error) {
    return { sent: false, message: error instanceof Error ? error.message : "Try again in a few minutes." };
  }
  await rememberNext(next);
  return { sent: true, message: RESET_SENT_MESSAGE };
}

/** Emails a reset link; the answer is the same whether or not there's an account. */
export async function sendResetLink(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) {
    return { sent: false, message: "Enter your email address." };
  }
  return send(email, safeNext(formData.get("next")));
}

/** "Change password" on the profile page: the same email, to the signed-in user. */
export async function sendOwnResetLink(): Promise<ForgotState> {
  const user = await getCurrentUser();
  if (!user.email) {
    return { sent: false, message: "Your account has no email address." };
  }
  const state = await send(user.email, null);
  return state.sent
    ? { sent: true, message: `We've sent ${user.email} a link to choose a new password. It works once, for an hour.` }
    : state;
}
