"use client";

import { MAX_DESCRIPTION_LENGTH } from "@app/shared";
import { useActionState } from "react";

import { removeEntry, saveDescription, type EntryFormState } from "./actions";

const initialState: EntryFormState = { message: null };

export function EntryForm({ id, description }: { id: string; description: string }) {
  const [saveState, saveAction, saving] = useActionState(saveDescription.bind(null, id), initialState);
  const [deleteState, deleteAction, deleting] = useActionState(removeEntry.bind(null, id), initialState);
  const busy = saving || deleting;

  return (
    <div className="flex flex-col gap-3 w-full">
      <form action={saveAction} className="flex flex-col gap-3">
        <textarea
          name="description"
          defaultValue={description}
          maxLength={MAX_DESCRIPTION_LENGTH}
          required
          rows={6}
          className="border border-gray-300 rounded px-3 py-2"
        />
        <button type="submit" disabled={busy} className="border rounded px-3 py-2">
          {saving ? "Saving..." : "Save"}
        </button>
      </form>

      <form
        action={deleteAction}
        onSubmit={(event) => {
          if (!window.confirm("Delete this entry? The photo and description will be removed. This can't be undone.")) {
            event.preventDefault();
          }
        }}
      >
        <button type="submit" disabled={busy} className="border border-red-600 text-red-600 rounded px-3 py-2 w-full">
          {deleting ? "Deleting..." : "Delete entry"}
        </button>
      </form>

      {saveState.message && <p>{saveState.message}</p>}
      {deleteState.message && <p>{deleteState.message}</p>}
    </div>
  );
}
