import { EMPTY_ENTRY_INFO, MAX_DESCRIPTION_LENGTH, parseChallengeSlot, type EntryInfo, type Wish } from "@app/shared";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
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
import { DetailsFields, TitleField } from "../../EntryInfoFields";
import { ExtraPhotosEditor, type PendingPhoto } from "../../ExtraPhotosEditor";
import { ImportanceSlider } from "../../ImportanceSlider";
import { chooseForChallenge, saveEntry } from "../../lib/entries";
import { PlayAllButton } from "../../PlayAllButton";
import { AppButton, AppText, COLORS, inputStyle } from "../../ui";
import { appendTranscript, useVoiceTakes } from "../../useVoiceTakes";
import { VoiceControls } from "../../VoiceControls";
import { WishFields } from "../../WishFields";

type PhotoSource = "camera" | "library";

export default function NewEntry() {
  const router = useRouter();
  const { session } = useSession();
  // pick=2 (from Three for Free): after Save it goes in that slot.
  const pickSlot = parseChallengeSlot(useLocalSearchParams<{ pick?: string }>().pick);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [importance, setImportance] = useState<number | null>(null);
  const [info, setInfo] = useState<EntryInfo>(EMPTY_ENTRY_INFO);
  const [extraPhotos, setExtraPhotos] = useState<PendingPhoto[]>([]);
  const [wish, setWish] = useState<Wish | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [needsSettings, setNeedsSettings] = useState(false);

  function showPermissionProblem(what: string, canAskAgain: boolean) {
    if (canAskAgain) {
      setMessage(`Allow access to your ${what} to continue.`);
    } else {
      // The OS won't ask again; the user has to change it in Settings.
      setMessage(`Access to your ${what} is turned off. Turn it on in Settings.`);
      setNeedsSettings(true);
    }
  }

  const voice = useVoiceTakes({
    onText: (text) => setDescription((previous) => appendTranscript(previous, text)),
    onMessage: (text) => {
      setMessage(text);
      setNeedsSettings(false);
    },
    onPermissionProblem: (canAskAgain) => showPermissionProblem("microphone", canAskAgain),
  });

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

  async function save() {
    if (!photoUri || !session) {
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const entryId = await saveEntry({
        userId: session.user.id,
        photoUri,
        description,
        // Any take means some of the description came from voice; it stays
        // "voice" even if the user then edited the text.
        source: voice.clips.length > 0 ? "voice" : "typed",
        importance,
        info,
        clips: voice.clips,
        extraPhotos,
        wish,
      });
      if (pickSlot) {
        // The heirloom is saved either way; if picking fails, the slot just
        // stays empty on the challenge screen (choose it from the list).
        await chooseForChallenge({ userId: session.user.id, slot: pickSlot, entryId }).catch(() => undefined);
      }
      router.back();
    } catch (error) {
      // Keep the photo and description so the user can retry.
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || voice.status !== "idle";
  const canSave = !!photoUri && description.trim().length > 0 && !busy;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {pickSlot && <AppText muted>After Save, this becomes treasure {pickSlot} of your Three for Free.</AppText>}
        <View style={styles.row}>
          <View style={styles.flex}>
            <AppButton title="Take photo" onPress={() => pickPhoto("camera")} disabled={busy} />
          </View>
          <View style={styles.flex}>
            <AppButton title="Choose photo" onPress={() => pickPhoto("library")} disabled={busy} />
          </View>
        </View>

        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="contain" />
        ) : (
          <AppText muted style={styles.placeholder}>No photo yet</AppText>
        )}

        <ImportanceSlider value={importance} onChange={setImportance} disabled={busy} />

        <TitleField info={info} onChange={setInfo} disabled={busy} />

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
          <PlayAllButton sources={voice.clips.map((clip) => clip.uri)} disabled={busy} />
        </View>

        <VoiceControls voice={voice} disabled={saving} firstLabel="Record description" />

        <DetailsFields info={info} onChange={setInfo} disabled={busy} />

        <WishFields wish={wish} onChange={setWish} disabled={busy} />

        <ExtraPhotosEditor
          pending={extraPhotos}
          onPendingChange={setExtraPhotos}
          onMessage={(text) => {
            setMessage(text);
            setNeedsSettings(false);
          }}
          onPermissionProblem={(what, canAskAgain) => showPermissionProblem(what, canAskAgain)}
          disabled={busy}
        />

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
  container: { padding: 12, paddingTop: 12, gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  // Description box with the play button beside it, aligned to the top.
  descriptionRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  // Square: tall enough to see the photo, short enough to leave room below.
  preview: { width: "100%", aspectRatio: 1, backgroundColor: COLORS.photoBackground },
  placeholder: { textAlign: "center", paddingVertical: 24 },
  input: { ...inputStyle, minHeight: 88, textAlignVertical: "top" },
});
