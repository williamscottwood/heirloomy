"use client";

import { MAX_DESCRIPTION_LENGTH, removeUploadedTakes, uploadTakes, type NewRecording } from "@app/shared";
import { useActionState, useState, useTransition } from "react";

import { createClient } from "@/lib/supabase/client";

import { PlayAllButton } from "../../play-all-button";

import { removeEntry, saveEntryEdits, type EntryFormState } from "./actions";
import { useBrowserRecorder } from "../../use-browser-recorder";
import { VoiceControls } from "../../voice-controls";

const initialState: EntryFormState = { message: null };

export function EntryForm({
  id,
  userId,
  description: savedDescription,
  recordingUrls,
  nextPosition,
}: {
  id: string;
  userId: string;
  description: string;
  /** Signed URLs of the entry's recordings, in order; empty for typed entries. */
  recordingUrls: string[];
  /** Position for the first new recording, after the existing ones. */
  nextPosition: number;
}) {
  const [description, setDescription] = useState(savedDescription);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [deleteState, deleteAction, deleting] = useActionState(removeEntry.bind(null, id), initialState);

  // New takes: their text is added to the description for editing; the audio
  // is saved only when Save is pressed.
  const recorder = useBrowserRecorder({
    onText: (text) => setDescription((previous) => (previous.trim() ? `${previous.trim()} ${text}` : text)),
    onMessage: setMessage,
  });
  const recording = recorder.status !== "idle";
  const busy = saving || deleting || recording;

  function save() {
    setMessage(null);
    startSaving(async () => {
      const supabase = createClient();
      let uploaded: NewRecording[] = [];
      try {
        uploaded = await uploadTakes(supabase, {
          userId,
          entryId: id,
          takes: recorder.takes,
          firstPosition: nextPosition,
        });
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Saving the recordings failed. Try again.");
        return;
      }
      // Redirects to the album when everything is saved.
      const result = await saveEntryEdits(id, description, uploaded);
      if (result.message) {
        await removeUploadedTakes(supabase, uploaded);
        setMessage(result.message);
      }
    });
  }

  const changed = description.trim() !== savedDescription || recorder.takes.length > 0;

  return (
    <div className="flex flex-col gap-4 w-full">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="flex flex-col gap-3"
      >
        <div className="flex items-start gap-3">
          <textarea
            name="description"
            aria-label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={MAX_DESCRIPTION_LENGTH}
            required
            readOnly={busy}
            rows={6}
            className="input font-serif text-xl leading-relaxed flex-1"
          />
          <PlayAllButton
            sources={[...recordingUrls, ...recorder.takes.map((take) => take.url)]}
            disabled={busy}
          />
        </div>

        {/* Voice: record another take; its words are added to the description. */}
        <VoiceControls
          recorder={recorder}
          disabled={saving || deleting}
          firstLabel={recordingUrls.length > 0 ? "Add a recording" : "Record description"}
        />

        <button type="submit" disabled={busy || !changed || !description.trim()} className="btn">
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

      {message && <p role="status">{message}</p>}
      {deleteState.message && <p>{deleteState.message}</p>}
    </div>
  );
}
