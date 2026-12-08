import { familyMemories, type EntryWithPhoto, type RecordingWithUrl } from "@app/shared";
import { useState } from "react";
import { Alert } from "react-native";

import { removeRecording } from "./lib/entries";
import { RecordingsPlayer } from "./RecordingsPlayer";
import { AppText } from "./ui";

/**
 * "Family memories": recordings relatives added to this heirloom, each with
 * who told it, its words and when. The owner can delete any of them; a
 * relative only their own. Shows nothing when there are none.
 */
export function FamilyMemories({
  entry,
  userId,
  onChanged,
}: {
  entry: EntryWithPhoto;
  userId: string | undefined;
  /** Called after a memory is deleted, to reload the entry. */
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const memories = familyMemories(entry);
  if (memories.length === 0) return null;
  const mine = entry.user_id === userId;

  async function doDelete(recording: RecordingWithUrl) {
    setBusy(true);
    setMessage(null);
    try {
      await removeRecording(recording.id);
      onChanged();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Deleting the memory failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete(recording: RecordingWithUrl) {
    Alert.alert("Delete this memory?", "The recording and its words will be removed. This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void doDelete(recording) },
    ]);
  }

  return (
    <>
      <RecordingsPlayer
        recordings={memories}
        heading="Family memories"
        onDelete={confirmDelete}
        canDelete={(recording) => mine || recording.added_by === userId}
        disabled={busy}
      />
      {message && <AppText>{message}</AppText>}
    </>
  );
}
