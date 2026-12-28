"use server";

import { validateNewPassword } from "@app/shared";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { safeNext } from "./next";

export type LoginState = { message: string | null };

// One action for both buttons; the clicked button's name/value ("intent")
// says which one.
export async function authenticate(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const intent = formData.get("intent");

  if (!email || !password) {
    return { message: "Enter an email and password." };
  }
  const invalid = intent === "sign-up" ? validateNewPassword(password) : null;
  if (invalid) {
    return { message: invalid };
  }

  const supabase = await createClient();
  const credentials = { email, password };
  const { data, error } =
    intent === "sign-up"
      ? await supabase.auth.signUp(credentials)
      : await supabase.auth.signInWithPassword(credentials);

  if (error) {
    return { message: error.message };
  }
  if (!data.session) {
    // Only happens if "Confirm email" is still on in the Supabase dashboard.
    return {
      message: safeNext(formData.get("next"))
        ? "Check your email to confirm your account, then open the invite link again."
        : "Check your email to confirm your account, then sign in.",
    };
  }

  redirect(safeNext(formData.get("next")) ?? "/");
}
