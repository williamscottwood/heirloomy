"use client";

import { useActionState } from "react";

import { acceptAlbumInvite, type FamilyActionState } from "../../family/actions";

/** "Open Grandma Rose's album": accepts the invite, then opens the album. */
export function AcceptInviteButton({ token, label }: { token: string; label: string }) {
  const [state, formAction, pending] = useActionState(
    acceptAlbumInvite.bind(null, token),
    { message: null } satisfies FamilyActionState,
  );
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <button type="submit" className="btn self-start" disabled={pending}>
        {pending ? "Opening…" : label}
      </button>
      {state.message && (
        <p role="alert" className="text-red-800">
          {state.message}
        </p>
      )}
    </form>
  );
}
