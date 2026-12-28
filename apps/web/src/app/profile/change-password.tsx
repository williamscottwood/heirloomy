"use client";

import { useActionState } from "react";

import { sendOwnResetLink, type ForgotState } from "../forgot-password/actions";

/** "Change password": emails the signed-in user a link to choose a new one. */
export function ChangePassword() {
  const [state, formAction, pending] = useActionState(sendOwnResetLink, { sent: false, message: null } satisfies ForgotState);
  if (state.sent) {
    return <p role="status">{state.message}</p>;
  }
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <button type="submit" className="link self-start" disabled={pending}>
        {pending ? "One moment…" : "Change password"}
      </button>
      {state.message && (
        <p role="alert" className="text-red-800">
          {state.message}
        </p>
      )}
    </form>
  );
}
