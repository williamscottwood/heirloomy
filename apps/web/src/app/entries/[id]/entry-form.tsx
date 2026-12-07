"use client";

import { MAX_DESCRIPTION_LENGTH } from "@app/shared";
import { useActionState } from "react";

import { PlayAllButton } from "../../play-all-button";

import { removeEntry, saveDescription, type EntryFormState } from "./actions";

const initialState: EntryFormState = { message: null };

export function EntryForm({
  id,
  description,
  recordingUrls,
}: {
  id: string;
  description: string;
  /** Signed URLs of the entry's recordings, in order; empty for typed entries. */
  recordingUrls: string[];
}) {
  const [saveState, saveAction, saving] = useActionState(saveDescription.bind(null, id), initialState);
  const [deleteState, deleteAction, deleting] = useActionState(removeEntry.bind(null, id), initialState);
  const busy = saving || deleting;

  return (
    <div className="flex flex-col gap-4 w-full">
      <form action={saveAction} className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <textarea
            name="description"
            aria-label="Description"
            defaultValue={description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            required
            rows={6}
            className="input font-serif text-xl leading-relaxed flex-1"
          />
          <PlayAllButton sources={recordingUrls} disabled={busy} />
        </div>
        <button type="submit" disabled={busy} className="btn">
          {saving ? "Saving..." : "Save"}
        </button>
      </form>

      <form
        action={deleteAction}
        onSubmit={(event) => {
          if (!window.confirm("Delete this entry? The photo, description and any voice recordings will be removed. This can't be undone.")) {
            event.preventDefault();
          }
        }}
      >
        <button type="submit" disabled={busy} className="btn btn-danger w-full">
          {deleting ? "Deleting..." : "Delete entry"}
        </button>
      </form>

      {saveState.message && <p>{saveState.message}</p>}
      {deleteState.message && <p>{deleteState.message}</p>}
    </div>
  );
}
