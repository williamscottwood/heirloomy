import { MAX_DESCRIPTION_LENGTH } from "@app/shared";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Button,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useSession } from "../../ctx";
import { DEV_MENU_TOP_SPACE } from "../../devSpacing";
import { saveTypedEntry } from "../../lib/entries";

type PhotoSource = "camera" | "library";

export default function NewEntry() {
  const router = useRouter();
  const { session } = useSession();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [needsSettings, setNeedsSettings] = useState(false);

  async function pickPhoto(source: PhotoSource) {
    setMessage(null);
    setNeedsSettings(false);

    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      const what = source === "camera" ? "camera" : "photos";
      if (permission.canAskAgain) {
        setMessage(`Allow access to your ${what} to add a photo.`);
      } else {
        // The OS won't ask again; the user has to change it in Settings.
        setMessage(`Access to your ${what} is turned off. Turn it on in Settings.`);
        setNeedsSettings(true);
      }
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
      await saveTypedEntry({ userId: session.user.id, photoUri, description });
      router.back();
    } catch (error) {
      // Keep the photo and description so the user can retry.
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const canSave = !!photoUri && description.trim().length > 0 && !saving;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.row}>
          <Button title="Take photo" onPress={() => pickPhoto("camera")} disabled={saving} />
          <Button title="Choose photo" onPress={() => pickPhoto("library")} disabled={saving} />
        </View>

        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="contain" />
        ) : (
          <Text style={styles.placeholder}>No photo yet</Text>
        )}

        <TextInput
          style={styles.input}
          placeholder="Describe the photo"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={MAX_DESCRIPTION_LENGTH}
          editable={!saving}
        />

        <Button title={saving ? "Saving..." : "Save"} onPress={save} disabled={!canSave} />
        {saving && <ActivityIndicator />}
        {message && <Text>{message}</Text>}
        {needsSettings && <Button title="Open Settings" onPress={() => Linking.openSettings()} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 16, paddingTop: 16 + DEV_MENU_TOP_SPACE, gap: 12 },
  row: { flexDirection: "row", justifyContent: "space-around" },
  preview: { width: "100%", height: 300, backgroundColor: "#eee" },
  placeholder: { textAlign: "center", paddingVertical: 40, color: "#666" },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 6,
    padding: 12,
    minHeight: 100,
    textAlignVertical: "top",
    fontSize: 16,
  },
});
