import type { RecordingWithUrl } from "@app/shared";

import { DeleteRecordingButton } from "./entries/[id]/delete-recording-button";
import { SpeakerNameEditor } from "./entries/[id]/speaker-name-editor";

function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

/**
 * An entry's voice recordings, in order, each with the browser's own audio
 * player (large, keyboard-accessible, works everywhere). Renders nothing for
 * typed entries. preload="none": audio only downloads when Play is pressed.
 * Each shows who told it, if known. With `entryId` (edit page), each also
 * gets a Delete button and a way to change who told it.
 */
export function Recordings({
  recordings,
  entryId,
}: {
  recordings: RecordingWithUrl[];
  entryId?: string;
}) {
  if (recordings.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2" aria-label="Voice recordings">
      <p className="font-serif text-muted">
        {recordings.length === 1 ? "Voice recording" : `${recordings.length} voice recordings`}
      </p>
      <ol className="flex flex-col gap-2">
        {recordings.map((recording, index) => (
          <li key={recording.id} className="flex flex-wrap items-center gap-3">
            {/* Who told it, on its own line above the player. */}
            {entryId ? (
              <span className="basis-full">
                <SpeakerNameEditor entryId={entryId} recordingId={recording.id} speaker={recording.speaker} />
              </span>
            ) : (
              recording.speaker && <span className="basis-full font-serif">Told by {recording.speaker}</span>
            )}
            {recordings.length > 1 && <span className="text-sm text-muted w-6">{index + 1}.</span>}
            {recording.audioUrl ? (
              <audio
                controls
                preload="none"
                src={recording.audioUrl}
                className="flex-1 min-w-60"
                aria-label={`Voice recording ${index + 1}, ${formatDuration(recording.duration_ms)}`}
              />
            ) : (
              <span className="text-sm text-muted">Recording unavailable. Refresh the page to try again.</span>
            )}
            <span className="text-sm text-muted">{formatDuration(recording.duration_ms)}</span>
            {recording.transcript && (
              <span className="basis-full font-serif italic text-muted">Family memory: {recording.transcript}</span>
            )}
            {entryId && (
              <DeleteRecordingButton
                entryId={entryId}
                recordingId={recording.id}
                label={recordings.length === 1 ? "this recording" : `recording ${index + 1}`}
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
