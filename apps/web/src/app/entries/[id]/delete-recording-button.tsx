"use client";

import { useActionState } from "react";

import { removeRecording, type EntryFormState } from "./actions";

const initialState: EntryFormState = { message: null };

/** Deletes one recording after the user confirms. The description is kept. */
export function DeleteRecordingButton({
  entryId,
  recordingId,
  label,
  keepsDescription = true,
}: {
  entryId: string;
  recordingId: string;
  /** e.g. "recording 2", for the confirmation and screen readers. */
  label: string;
  /** Mention that the description is kept (true for the owner's takes). */
  keepsDescription?: boolean;
}) {
  const [state, action, pending] = useActionState(
    removeRecording.bind(null, entryId, recordingId),
    initialState,
  );
  return (
    <form
      action={action}
      onSubmit={(event) => {
        const kept = keepsDescription ? " The description stays as it is." : "";
        if (!window.confirm(`Delete ${label}?${kept} This can't be undone.`)) {
          event.preventDefault();
        }
      }}
      className="flex items-center gap-2"
    >
      <button type="submit" disabled={pending} className="btn btn-danger px-3 py-1 text-sm" aria-label={`Delete ${label}`}>
        {pending ? "Deleting..." : "Delete"}
      </button>
      {state.message && <span role="status" className="text-sm">{state.message}</span>}
    </form>
  );
}
