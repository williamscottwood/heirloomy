"use client";

import { useActionState } from "react";

import { stopInvitations, type StopState } from "./actions";

export function StopButton({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(
    stopInvitations.bind(null, token),
    { done: false, message: null } satisfies StopState,
  );
  if (state.done) {
    return (
      <p role="status" className="text-lg">
        Done. No one can send you an invitation from Heirloomy any more.
      </p>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <p className="text-lg leading-snug">
        Someone sent you an invitation through Heirloomy. If you&rsquo;d rather not get any more, from anyone, press
        the button.
      </p>
      <button type="submit" className="btn self-start" disabled={pending}>
        {pending ? "One moment…" : "Don't email me again"}
      </button>
      {state.message && (
        <p role="alert" className="text-red-800">
          {state.message}
        </p>
      )}
    </form>
  );
}
