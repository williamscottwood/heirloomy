"use client";

import { MAX_MEMORY_TRANSCRIPT_LENGTH, addFamilyMemories } from "@app/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { createClient } from "@/lib/supabase/client";

import { useBrowserRecorder } from "../../use-browser-recorder";
import { VoiceControls } from "../../voice-controls";

/**
 * "+ Add your memory" for a relative viewing a shared heirloom: record one
 * or more takes, check each one's words (never saved unseen), then Save.
 * Remounted after saving (see AddMemory) so it starts fresh.
 */
export function AddMemory(props: { entryId: string; ownerId: string; firstPosition: number; defaultSpeaker: string | null }) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  if (!open) {
    return (
      <button type="button" className="link self-start" onClick={() => setOpen(true)}>
        + Add your memory
      </button>
    );
  }
  return (
    <MemoryRecorder
      key={round}
      {...props}
      onSaved={() => setRound((n) => n + 1)}
      onCancel={() => setOpen(false)}
    />
  );
}

function MemoryRecorder({
  entryId,
  ownerId,
  firstPosition,
  defaultSpeaker,
  onSaved,
  onCancel,
}: {
  entryId: string;
  ownerId: string;
  firstPosition: number;
  defaultSpeaker: string | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  // One text per take, in the same order (onText runs just before a take is kept).
  const [texts, setTexts] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const recorder = useBrowserRecorder({
    onText: (text) => setTexts((current) => [...current, text]),
    onMessage: setMessage,
  });
  const { setSpeaker } = recorder;

  useEffect(() => {
    if (defaultSpeaker) setSpeaker(defaultSpeaker);
  }, [defaultSpeaker, setSpeaker]);

  const busy = saving || recorder.status !== "idle";

  function save() {
    setMessage(null);
    startSaving(async () => {
      try {
        await addFamilyMemories(createClient(), {
          ownerId,
          entryId,
          firstPosition,
          memories: recorder.takes.map((take, index) => ({ ...take, transcript: texts[index] ?? "" })),
        });
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Saving your memory failed. Try again.");
        return;
      }
      router.refresh(); // show it under Family memories
      onSaved();
    });
  }

  return (
    <section className="flex flex-col gap-3 border-l-4 border-accent pl-4" aria-labelledby="add-memory-title">
      <h2 id="add-memory-title" className="font-serif text-xl font-semibold">
        Your memory of it
      </h2>
      <p className="text-muted">
        Tell what you remember about it, in your own voice. Your words are written out so you can check them
        before saving.
      </p>
      <VoiceControls recorder={recorder} disabled={busy} firstLabel="Record your memory" />

      {recorder.takes.map((take, index) => (
        <div key={take.url} className="flex flex-col gap-2">
          <audio controls preload="metadata" src={take.url} className="w-full" aria-label={`Your recording ${index + 1}`} />
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted">Your words (fix anything that was misheard)</span>
            <textarea
              value={texts[index] ?? ""}
              onChange={(event) =>
                setTexts((current) => current.map((text, i) => (i === index ? event.target.value : text)))
              }
              maxLength={MAX_MEMORY_TRANSCRIPT_LENGTH}
              rows={3}
              readOnly={saving}
              className="input font-serif"
            />
          </label>
        </div>
      ))}

      {message && (
        <p role="alert" className="text-red-800">
          {message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="btn" onClick={save} disabled={busy || recorder.takes.length === 0}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" className="link" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </section>
  );
}
