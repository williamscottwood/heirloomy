import type { RecordingWithUrl } from "@app/shared";

import { DeleteRecordingButton } from "./entries/[id]/delete-recording-button";
import { PlayAllButton } from "./play-all-button";

/**
 * "Family memories" on an heirloom's page: recordings relatives added, each
 * with who told it, a play button, its words and the date. Delete shows for
 * the album owner (any memory) and for the relative who recorded it.
 * Nothing when there are none.
 */
export function FamilyMemories({
  entryId,
  memories,
  viewerId,
  viewerIsOwner,
}: {
  entryId: string;
  memories: RecordingWithUrl[];
  viewerId: string;
  viewerIsOwner: boolean;
}) {
  if (memories.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-3" aria-labelledby="family-memories">
      <h2 id="family-memories" className="font-serif text-2xl font-semibold">
        Family memories
      </h2>
      <ul className="flex flex-col gap-3">
        {memories.map((memory) => (
          <li key={memory.id} className="print flex flex-col gap-2 border-l-4 border-l-accent p-4">
            <div className="flex items-start gap-3">
              <div className="flex flex-1 flex-col gap-1">
                <p className="font-serif text-lg font-semibold">
                  {memory.speaker ? `Told by ${memory.speaker}` : "A family memory"}
                </p>
                {memory.transcript && (
                  <p className="font-serif italic leading-relaxed whitespace-pre-line">{memory.transcript}</p>
                )}
                <p className="text-sm text-muted">{new Date(memory.created_at).toLocaleDateString()}</p>
              </div>
              <PlayAllButton sources={memory.audioUrl ? [memory.audioUrl] : []} small />
            </div>
            {(viewerIsOwner || memory.added_by === viewerId) && (
              <DeleteRecordingButton
                entryId={entryId}
                recordingId={memory.id}
                label={memory.added_by === viewerId ? "your memory" : "this family memory"}
                keepsDescription={false}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
