"use client";

import { MAX_SPEAKER_LENGTH } from "@app/shared";
import { useState, useTransition } from "react";

import { renameRecordingSpeaker } from "./actions";

/**
 * On the edit page: who is telling one saved recording. Shows the name (or
 * "Add a name") with a link to change it; the new name is saved straight away.
 */
export function SpeakerNameEditor({
  entryId,
  recordingId,
  speaker,
}: {
  entryId: string;
  recordingId: string;
  speaker: string | null;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(speaker ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  function save() {
    setMessage(null);
    startSaving(async () => {
      const result = await renameRecordingSpeaker(entryId, recordingId, name);
      if (result.message) {
        setMessage(result.message);
      } else {
        setEditing(false);
      }
    });
  }

  if (!editing) {
    return (
      <span className="flex flex-wrap items-center gap-2 text-sm">
        {speaker && <span className="text-muted">Told by {speaker}</span>}
        <button
          type="button"
          className="link"
          onClick={() => {
            setName(speaker ?? "");
            setEditing(true);
          }}
        >
          {speaker ? "Change name" : "Add who's telling it"}
        </button>
      </span>
    );
  }

  return (
    <span className="flex w-full flex-wrap items-center gap-2">
      <input
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          // Enter saves the name, not the whole page.
          if (event.key === "Enter") {
            event.preventDefault();
            save();
          }
        }}
        placeholder="e.g. Aunt Mary"
        aria-label="Who's telling this recording"
        maxLength={MAX_SPEAKER_LENGTH}
        readOnly={saving}
        className="input flex-1 min-w-48 py-1"
        autoFocus
      />
      <button type="button" className="btn py-1" onClick={save} disabled={saving}>
        {saving ? "Saving..." : "Save name"}
      </button>
      <button type="button" className="link" onClick={() => setEditing(false)} disabled={saving}>
        Cancel
      </button>
      {message && <span role="status">{message}</span>}
    </span>
  );
}
