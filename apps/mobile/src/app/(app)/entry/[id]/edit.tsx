import {
  ownerRecordings,
  EMPTY_ENTRY_INFO,
  MAX_DESCRIPTION_LENGTH,
  cleanCaption,
  cleanEntryInfo,
  nextPhotoPosition,
  nextRecordingPosition,
  sameWish,
  type EntryInfo,
  type ExtraPhotoWithUrl,
  type RecordingWithUrl,
  type Wish,
} from "@app/shared";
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

import { DetailsFields, TitleField } from "../../../../EntryInfoFields";
import { ExtraPhotosEditor, type PendingPhoto } from "../../../../ExtraPhotosEditor";
import { ImportanceSlider } from "../../../../ImportanceSlider";
import { useSession } from "../../../../ctx";
import {
  addClipsToEntry,
  addPhotosToEntry,
  getEntry,
  removeEntry,
  removeExtraPhoto,
  removeRecording,
  renameRecording,
  saveEntryWish,
  savePhotoCaptions,
  updateEntry,
  type EntryWithPhoto,
} from "../../../../lib/entries";
import { PlayAllButton } from "../../../../PlayAllButton";
import { RecordingsPlayer } from "../../../../RecordingsPlayer";
import { AppButton, AppText, COLORS, inputStyle } from "../../../../ui";
import { appendTranscript, useVoiceTakes } from "../../../../useVoiceTakes";
import { VoiceControls } from "../../../../VoiceControls";
import { WishFields } from "../../../../WishFields";

/** Editing an entry. Viewing it is the screen next door (index.tsx). */
export default function EditEntryScreen() {
  const router = useRouter();
  // wish=open (from Three for Free) opens the wish fields straight away.
  // Save and Back return to whichever screen opened this one.
  const { id, wish: wishParam } = useLocalSearchParams<{ id: string; wish?: string }>();
  const [entry, setEntry] = useState<EntryWithPhoto | null>(null);
  const [description, setDescription] = useState("");
  const [importance, setImportance] = useState<number | null>(null);
  const [info, setInfo] = useState<EntryInfo>(EMPTY_ENTRY_INFO);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [wish, setWish] = useState<Wish | null>(null);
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
        // Family members can view a shared entry but never edit it.
        if (loaded && loaded.user_id !== session?.user.id) {
          router.replace({ pathname: "/entry/[id]", params: { id } });
          return;
        }
        setEntry(loaded);
        setDescription(loaded?.description ?? "");
        setImportance(loaded?.importance ?? null);
        if (loaded) setInfo(infoOf(loaded));
        if (loaded) setWish(loaded.wish);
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
      if (detailsChanged(entry)) {
        const cleaned = cleanEntryInfo(info);
        await updateEntry(id, { description, importance, ...cleaned });
        setEntry({ ...entry, description: description.trim(), importance, ...cleaned });
      }
      if (!sameWish(wish, entry.wish)) {
        await saveEntryWish(id, wish);
        setEntry((current) => current && { ...current, wish });
      }
      // Extra photos next. Once added they're saved, so they leave the
      // screen's list: tapping Save again after a later failure won't add
      // them twice.
      if (pendingPhotos.length > 0) {
        await addPhotosToEntry({
          userId: session.user.id,
          entryId: id,
          photos: pendingPhotos,
          firstPosition: nextPhotoPosition(entry.extraPhotos),
        });
        setPendingPhotos([]);
      }
      const changes = captionChanges(entry.extraPhotos);
      if (changes.length > 0) {
        await savePhotoCaptions(changes);
        setEntry((current) => current && {
          ...current,
          extraPhotos: current.extraPhotos.map((photo) => {
            const change = changes.find((c) => c.id === photo.id);
            return change ? { ...photo, caption: cleanCaption(change.caption) } : photo;
          }),
        });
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

  /** Saved photos whose caption was changed on this screen. */
  function captionChanges(saved: ExtraPhotoWithUrl[]) {
    return saved.flatMap((photo) => {
      const edited = captions[photo.id];
      return edited !== undefined && cleanCaption(edited) !== photo.caption ? [{ id: photo.id, caption: edited }] : [];
    });
  }

  async function doRemovePhoto(photo: ExtraPhotoWithUrl) {
    setBusy(true);
    setMessage(null);
    try {
      await removeExtraPhoto(photo.id);
      setEntry((current) => current && { ...current, extraPhotos: current.extraPhotos.filter((p) => p.id !== photo.id) });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function confirmRemovePhoto(photo: ExtraPhotoWithUrl) {
    Alert.alert("Remove this photo?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => void doRemovePhoto(photo) },
    ]);
  }

  /** True if the description, importance, title or details differ from what's saved. */
  function detailsChanged(saved: EntryWithPhoto): boolean {
    return (
      description.trim() !== saved.description ||
      importance !== saved.importance ||
      JSON.stringify(cleanEntryInfo(info)) !== JSON.stringify(infoOf(saved))
    );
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
    (!!entry && (detailsChanged(entry) || captionChanges(entry.extraPhotos).length > 0)) ||
    pendingPhotos.length > 0 ||
    (!!entry && !sameWish(wish, entry.wish)) ||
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
              onRename={async (recording, name) => {
                await renameRecording(recording.id, name);
                const speaker = name.trim() || null;
                setEntry((current) => current && {
                  ...current,
                  recordings: current.recordings.map((r) => (r.id === recording.id ? { ...r, speaker } : r)),
                });
              }}
              disabled={working}
            />
            <TitleField info={info} onChange={setInfo} disabled={working} />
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
                  ...ownerRecordings(entry).flatMap((r) => (r.audioUrl ? [r.audioUrl] : [])),
                  ...voice.clips.map((clip) => clip.uri),
                ]}
                disabled={working}
              />
            </View>
            <VoiceControls voice={voice} disabled={busy} firstLabel="Add a recording" />
            {/* key: starts open when the loaded entry already has details. */}
            <DetailsFields key={entry.id} info={info} onChange={setInfo} disabled={working} />
            {/* key: starts open when the loaded entry already has a wish. */}
            <WishFields
              key={`wish-${entry.id}`}
              wish={wish}
              onChange={setWish}
              disabled={working}
              startOpen={wishParam === "open"}
            />
            <ExtraPhotosEditor
              saved={entry.extraPhotos}
              captions={captions}
              onCaptionChange={(photoId, caption) => setCaptions((current) => ({ ...current, [photoId]: caption }))}
              onRemoveSaved={confirmRemovePhoto}
              pending={pendingPhotos}
              onPendingChange={setPendingPhotos}
              onMessage={(text) => {
                setMessage(text);
                setNeedsSettings(false);
              }}
              onPermissionProblem={(what, canAskAgain) => {
                if (canAskAgain) {
                  setMessage(`Allow access to your ${what} to continue.`);
                } else {
                  setMessage(`Access to your ${what} is turned off. Turn it on in Settings.`);
                  setNeedsSettings(true);
                }
              }}
              disabled={working}
            />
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

/** The saved title and details, in the same shape the fields use. */
function infoOf(entry: EntryWithPhoto): EntryInfo {
  return cleanEntryInfo(entry);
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
