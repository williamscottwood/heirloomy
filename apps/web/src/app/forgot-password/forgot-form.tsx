"use client";

import { useActionState } from "react";

import { sendResetLink, type ForgotState } from "./actions";

const initialState: ForgotState = { sent: false, message: null };

export function ForgotForm({ next = null }: { next?: string | null }) {
  const [state, formAction, pending] = useActionState(sendResetLink, initialState);
  if (state.sent) {
    return (
      <p role="status" className="text-lg leading-snug">
        {state.message}
      </p>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <p className="text-lg leading-snug">
        Enter the email address you signed up with. We&rsquo;ll send you a link to choose a new password.
      </p>
      {next && <input type="hidden" name="next" value={next} />}
      <label className="flex flex-col gap-1">
        <span className="text-muted">Email</span>
        <input name="email" type="email" autoComplete="email" required className="input" />
      </label>
      {state.message && (
        <p role="alert" className="text-red-800">
          {state.message}
        </p>
      )}
      <button type="submit" className="btn self-start" disabled={pending}>
        {pending ? "One moment…" : "Send me a link"}
      </button>
    </form>
  );
}
