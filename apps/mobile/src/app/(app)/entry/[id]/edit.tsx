import { MAX_DESCRIPTION_LENGTH, nextRecordingPosition, type RecordingWithUrl } from "@app/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { ImportanceSlider } from "../../../../ImportanceSlider";
import { useSession } from "../../../../ctx";
import {
  addClipsToEntry,
  getEntry,
  removeEntry,
  removeRecording,
  updateEntry,
  type EntryWithPhoto,
} from "../../../../lib/entries";
import { PlayAllButton } from "../../../../PlayAllButton";
import { RecordingsPlayer } from "../../../../RecordingsPlayer";
import { AppButton, AppText, COLORS, inputStyle } from "../../../../ui";
import { appendTranscript, useVoiceTakes } from "../../../../useVoiceTakes";
import { VoiceControls } from "../../../../VoiceControls";

/** Editing an entry. Viewing it is the screen next door (index.tsx). */
export default function EditEntryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<EntryWithPhoto | null>(null);
  const [description, setDescription] = useState("");
  const [importance, setImportance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [needsSettings, setNeedsSettings] = useState(false);
  const { session } = useSession();

  // New takes recorded on this screen: their text is added to the
  // description for editing, and they are saved with it when Save is pressed.
  const voice = useVoiceTakes({
    onText: (text) => setDescription((previous) => appendTranscript(previous, text)),
    onMessage: (text) => {
      setMessage(text);
      setNeedsSettings(false);
    },
    onPermissionProblem: (canAskAgain) => {
      if (canAskAgain) {
        setMessage("Allow access to your microphone to continue.");
      } else {
        setMessage("Access to your microphone is turned off. Turn it on in Settings.");
        setNeedsSettings(true);
      }
    },
  });

  useEffect(() => {
    let cancelled = false;
    getEntry(id)
      .then((loaded) => {
        if (cancelled) return;
        setEntry(loaded);
        setDescription(loaded?.description ?? "");
        setImportance(loaded?.importance ?? null);
        if (!loaded) setMessage("That entry no longer exists.");
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Couldn't load the entry.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function save() {
    if (!entry || !session) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      // The description first: if the recordings then fail, pressing Save
      // again only retries the recordings, so nothing is saved twice.
      if (description.trim() !== entry.description || importance !== entry.importance) {
        await updateEntry(id, { description, importance });
        setEntry({ ...entry, description: description.trim(), importance });
      }
      // New takes play after the ones already saved.
      const firstPosition = nextRecordingPosition(entry.recordings);
      await addClipsToEntry({ userId: session.user.id, entryId: id, clips: voice.clips, firstPosition });
      // Back to the view screen, which reloads to show the changes.
      router.back();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function doDelete() {
    setBusy(true);
    setMessage(null);
    try {
      await removeEntry(id);
      // Straight back to the album: the view screen behind this one is gone.
      router.dismissTo("/");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  async function doDeleteRecording(recording: RecordingWithUrl) {
    setBusy(true);
    setMessage(null);
    try {
      await removeRecording(recording.id);
      setEntry((current) =>
        current && { ...current, recordings: current.recordings.filter((r) => r.id !== recording.id) },
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function confirmDeleteRecording(recording: RecordingWithUrl) {
    Alert.alert(
      "Delete this recording?",
      "The recording will be removed. The description stays as it is. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void doDeleteRecording(recording) },
      ],
    );
  }

  function confirmDelete() {
    Alert.alert("Delete this entry?", "The photo, description and any voice recordings will be removed. This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void doDelete() },
    ]);
  }

  if (loading) {
    return <ActivityIndicator style={styles.loading} />;
  }

  const working = busy || voice.status !== "idle";
  const changed =
    (!!entry && (description.trim() !== entry.description || importance !== entry.importance)) ||
    voice.clips.length > 0;
  const canSave = changed && description.trim().length > 0 && !working;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {entry && (
          <>
            {entry.photoUrl ? (
              <Image source={{ uri: entry.photoUrl }} style={styles.preview} resizeMode="contain" />
            ) : (
              <AppText muted style={styles.placeholder}>Photo unavailable</AppText>
            )}
            <ImportanceSlider value={importance} onChange={setImportance} disabled={working} />
            <AppText muted>
              {new Date(entry.created_at).toLocaleString()} · {entry.source}
            </AppText>
            <RecordingsPlayer
              recordings={entry.recordings}
              onDelete={confirmDeleteRecording}
              disabled={working}
            />
            <View style={styles.descriptionRow}>
              <TextInput
                style={[styles.input, styles.flex]}
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={MAX_DESCRIPTION_LENGTH}
                editable={!working}
              />
              <PlayAllButton
                sources={[
                  ...entry.recordings.flatMap((r) => (r.audioUrl ? [r.audioUrl] : [])),
                  ...voice.clips.map((clip) => clip.uri),
                ]}
                disabled={working}
              />
            </View>
            <VoiceControls voice={voice} disabled={busy} firstLabel="Add a recording" />
            <AppButton title={busy ? "Working..." : "Save"} onPress={save} disabled={!canSave} />
            <AppButton title="Delete entry" color={COLORS.danger} onPress={confirmDelete} disabled={working} />
          </>
        )}
        {message && <AppText>{message}</AppText>}
        {needsSettings && <AppButton title="Open Settings" onPress={() => Linking.openSettings()} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: 16 },
  container: { padding: 12, paddingTop: 12, gap: 8 },
  // Square: tall enough to see the photo, short enough to leave room below.
  preview: { width: "100%", aspectRatio: 1, backgroundColor: COLORS.photoBackground },
  placeholder: { textAlign: "center", paddingVertical: 40 },
  // Description box with the play button beside it, aligned to the top.
  descriptionRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  input: { ...inputStyle, minHeight: 88, textAlignVertical: "top" },
});
