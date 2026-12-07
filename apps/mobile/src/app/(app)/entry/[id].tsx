import { MAX_DESCRIPTION_LENGTH, type RecordingWithUrl } from "@app/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { DEV_MENU_TOP_SPACE } from "../../../devSpacing";
import {
  getEntry,
  removeEntry,
  removeRecording,
  updateDescription,
  type EntryWithPhoto,
} from "../../../lib/entries";
import { PlayAllButton } from "../../../PlayAllButton";
import { RecordingsPlayer } from "../../../RecordingsPlayer";
import { AppButton, AppText, COLORS, inputStyle } from "../../../ui";

export default function EntryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<EntryWithPhoto | null>(null);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getEntry(id)
      .then((loaded) => {
        if (cancelled) return;
        setEntry(loaded);
        setDescription(loaded?.description ?? "");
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
    setBusy(true);
    setMessage(null);
    try {
      await updateDescription(id, description);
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
      router.back();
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

  const changed = !!entry && description.trim() !== entry.description;
  const canSave = changed && description.trim().length > 0 && !busy;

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
            <AppText muted>
              {new Date(entry.created_at).toLocaleString()} · {entry.source}
            </AppText>
            <RecordingsPlayer
              recordings={entry.recordings}
              onDelete={confirmDeleteRecording}
              disabled={busy}
            />
            <View style={styles.descriptionRow}>
              <TextInput
                style={[styles.input, styles.flex]}
                value={description}
                onChangeText={setDescription}
                multiline
                maxLength={MAX_DESCRIPTION_LENGTH}
                editable={!busy}
              />
              <PlayAllButton
                sources={entry.recordings.flatMap((r) => (r.audioUrl ? [r.audioUrl] : []))}
                disabled={busy}
              />
            </View>
            <AppButton title={busy ? "Working..." : "Save"} onPress={save} disabled={!canSave} />
            <AppButton title="Delete entry" color={COLORS.danger} onPress={confirmDelete} disabled={busy} />
          </>
        )}
        {message && <AppText>{message}</AppText>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: 16 + DEV_MENU_TOP_SPACE },
  container: { padding: 16, paddingTop: 16 + DEV_MENU_TOP_SPACE, gap: 12 },
  // Tall enough that portrait photos fill the screen width.
  preview: { width: "100%", aspectRatio: 3 / 4, backgroundColor: COLORS.photoBackground },
  placeholder: { textAlign: "center", paddingVertical: 40 },
  // Description box with the play button beside it, aligned to the top.
  descriptionRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  input: { ...inputStyle, minHeight: 100, textAlignVertical: "top" },
});
