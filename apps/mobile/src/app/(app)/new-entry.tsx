import { MAX_DESCRIPTION_LENGTH } from "@app/shared";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from "expo-audio";
import { File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { useSession } from "../../ctx";
import { DEV_MENU_TOP_SPACE } from "../../devSpacing";
import { saveEntry, type RecordedClip } from "../../lib/entries";
import { transcribeRecording } from "../../lib/transcription";
import { PlayAllButton } from "../../PlayAllButton";
import { AppButton, AppText, FONT_SIZE } from "../../ui";

type PhotoSource = "camera" | "library";
type VoiceStatus = "idle" | "recording" | "transcribing";

const MAX_RECORDING_MS = 2 * 60 * 1000;

// Speech doesn't need stereo or music-quality bitrate: mono 64 kbps keeps a
// 2-minute clip around 1 MB (.m4a / AAC on both iOS and Android).
const VOICE_RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
};

/** Deletes a temporary file, ignoring errors (it may already be gone). */
function deleteQuietly(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Nothing to do: the OS clears the cache folder eventually anyway.
  }
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function NewEntry() {
  const router = useRouter();
  const { session } = useSession();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [needsSettings, setNeedsSettings] = useState(false);

  const recorder = useAudioRecorder(VOICE_RECORDING);
  const recorderState = useAudioRecorderState(recorder);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  // True once any of the description came from voice; saved as source "voice"
  // even if the user then edits the text.
  const [usedVoice, setUsedVoice] = useState(false);
  // Every take that produced text, saved with the entry in this order.
  const [clips, setClips] = useState<RecordedClip[]>([]);
  const finishing = useRef(false);

  // Delete the temporary playback copies when leaving this screen (after
  // saving or cancelling); the saved versions live in Supabase Storage.
  const clipsRef = useRef<RecordedClip[]>([]);
  clipsRef.current = clips;
  useEffect(() => () => clipsRef.current.forEach((clip) => deleteQuietly(clip.uri)), []);

  function showPermissionProblem(what: string, canAskAgain: boolean) {
    if (canAskAgain) {
      setMessage(`Allow access to your ${what} to continue.`);
    } else {
      // The OS won't ask again; the user has to change it in Settings.
      setMessage(`Access to your ${what} is turned off. Turn it on in Settings.`);
      setNeedsSettings(true);
    }
  }

  async function pickPhoto(source: PhotoSource) {
    setMessage(null);
    setNeedsSettings(false);

    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showPermissionProblem(source === "camera" ? "camera" : "photos", permission.canAskAgain);
      return;
    }

    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

    const uri = result.canceled ? null : result.assets[0]?.uri;
    if (uri) {
      setPhotoUri(uri);
    }
  }

  async function startRecording() {
    setMessage(null);
    setNeedsSettings(false);

    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      showPermissionProblem("microphone", permission.canAskAgain);
      return;
    }

    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      finishing.current = false;
      recorder.record();
      setVoiceStatus("recording");
    } catch {
      setMessage("Couldn't start recording. Try again.");
    }
  }

  const finishRecording = useCallback(async () => {
    if (finishing.current) {
      return;
    }
    finishing.current = true;
    setVoiceStatus("transcribing");
    try {
      const durationMs = recorder.getStatus().durationMillis;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri) {
        throw new Error("The recording couldn't be saved. Try again.");
      }
      // Read the audio now: the recorder may reuse the same file for the
      // next take, which would overwrite this one.
      const audio = await new File(uri).arrayBuffer();
      // A private copy of this take, so it can be played back before saving.
      const copy = new File(Paths.cache, `take-${Date.now()}.m4a`);
      copy.create();
      await copy.write(audio);
      const text = await transcribeRecording(audio);
      if (!text) {
        // A take with no words isn't worth keeping.
        setMessage("No speech was heard. Try again a little closer to the microphone.");
        deleteQuietly(copy.uri);
      } else {
        // Never saved automatically: the text goes into the box for editing,
        // and the take is kept to be saved with the entry.
        setDescription((previous) => (previous.trim() ? `${previous.trim()} ${text}` : text));
        setClips((previous) => [...previous, { audio, durationMs, uri: copy.uri }]);
        setUsedVoice(true);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Transcription failed. Try again.");
    } finally {
      setVoiceStatus("idle");
    }
  }, [recorder]);

  // Stop automatically at the 2-minute limit.
  useEffect(() => {
    if (voiceStatus === "recording" && recorderState.durationMillis >= MAX_RECORDING_MS) {
      void finishRecording();
    }
  }, [voiceStatus, recorderState.durationMillis, finishRecording]);

  async function save() {
    if (!photoUri || !session) {
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await saveEntry({
        userId: session.user.id,
        photoUri,
        description,
        source: usedVoice ? "voice" : "typed",
        clips,
      });
      router.back();
    } catch (error) {
      // Keep the photo and description so the user can retry.
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || voiceStatus !== "idle";
  const canSave = !!photoUri && description.trim().length > 0 && !busy;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.row}>
          <AppButton title="Take photo" onPress={() => pickPhoto("camera")} disabled={busy} />
          <AppButton title="Choose photo" onPress={() => pickPhoto("library")} disabled={busy} />
        </View>

        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="contain" />
        ) : (
          <AppText muted style={styles.placeholder}>No photo yet</AppText>
        )}

        <View style={styles.descriptionRow}>
          <TextInput
            style={[styles.input, styles.flex]}
            placeholder="Describe the photo, or tap Record and say it"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={MAX_DESCRIPTION_LENGTH}
            editable={!busy}
          />
          <PlayAllButton sources={clips.map((clip) => clip.uri)} disabled={busy} />
        </View>

        {voiceStatus === "recording" ? (
          <View style={styles.recordRow}>
            <AppText>
              Recording {formatDuration(recorderState.durationMillis)} /{" "}
              {formatDuration(MAX_RECORDING_MS)}
            </AppText>
            <AppButton title="Stop" onPress={() => void finishRecording()} />
          </View>
        ) : voiceStatus === "transcribing" ? (
          <View style={styles.recordRow}>
            <ActivityIndicator />
            <AppText>Transcribing...</AppText>
          </View>
        ) : (
          <AppButton
            title={clips.length > 0 ? "Record more" : "Record description"}
            onPress={startRecording}
            disabled={saving}
          />
        )}
        {clips.length > 0 && (
          <AppText muted>
            {clips.length === 1
              ? `1 recording (${formatDuration(clips[0]?.durationMs ?? 0)}) will be saved with this entry.`
              : `${clips.length} recordings will be saved with this entry.`}
          </AppText>
        )}

        <AppButton title={saving ? "Saving..." : "Save"} onPress={save} disabled={!canSave} />
        {saving && <ActivityIndicator />}
        {message && <AppText>{message}</AppText>}
        {needsSettings && <AppButton title="Open Settings" onPress={() => Linking.openSettings()} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 16, paddingTop: 16 + DEV_MENU_TOP_SPACE, gap: 12 },
  row: { gap: 12 },
  // Description box with the play button beside it, aligned to the top.
  descriptionRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  recordRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  // Tall enough that portrait photos fill the screen width.
  preview: { width: "100%", aspectRatio: 3 / 4, backgroundColor: "#eee" },
  placeholder: { textAlign: "center", paddingVertical: 40 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    padding: 12,
    minHeight: 100,
    textAlignVertical: "top",
    fontSize: FONT_SIZE.input,
  },
});
