"use client";

import { useActionState } from "react";

import { openHeirloom, type OpenHeirloomState } from "./actions";

export function OpenHeirloomButton({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(
    openHeirloom.bind(null, token),
    { message: null } satisfies OpenHeirloomState,
  );
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <button type="submit" className="btn self-start" disabled={pending}>
        {pending ? "Opening…" : "See the heirloom"}
      </button>
      {state.message && (
        <p role="alert" className="text-red-800">
          {state.message}
        </p>
      )}
    </form>
  );
}
