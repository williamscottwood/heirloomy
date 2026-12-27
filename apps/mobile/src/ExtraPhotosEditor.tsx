import { MAX_CAPTION_LENGTH, MAX_EXTRA_PHOTOS, type ExtraPhotoWithUrl } from "@app/shared";
import * as ImagePicker from "expo-image-picker";
import { Image, Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppText, COLORS, inputStyle } from "./ui";

/** A photo picked on this screen, waiting for Save. `uri` is a local file. */
export type PendingPhoto = { key: string; uri: string; caption: string };

let nextKey = 0;

/**
 * Extra photos on the New entry and Edit screens: "+ Add photos" (take one,
 * or choose one or several), each shown small with an optional caption and
 * Remove. New ones are saved with the screen's Save button. Saved ones (Edit
 * screen) can have their captions changed (also saved with Save) or be
 * removed straight away.
 */
export function ExtraPhotosEditor({
  saved = [],
  captions = {},
  onCaptionChange,
  onRemoveSaved,
  pending,
  onPendingChange,
  onMessage,
  onPermissionProblem,
  disabled,
}: {
  saved?: ExtraPhotoWithUrl[];
  /** Captions being edited for saved photos, by photo id. */
  captions?: Record<string, string>;
  onCaptionChange?: (id: string, caption: string) => void;
  onRemoveSaved?: (photo: ExtraPhotoWithUrl) => void;
  pending: PendingPhoto[];
  onPendingChange: (pending: PendingPhoto[]) => void;
  onMessage: (message: string | null) => void;
  onPermissionProblem: (what: "camera" | "photos", canAskAgain: boolean) => void;
  disabled?: boolean;
}) {
  const room = MAX_EXTRA_PHOTOS - saved.length - pending.length;
  const hasAny = saved.length + pending.length > 0;

  async function add(source: "camera" | "library") {
    onMessage(null);
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      onPermissionProblem(source === "camera" ? "camera" : "photos", permission.canAskAgain);
      return;
    }
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 1,
            allowsMultipleSelection: true,
            selectionLimit: room,
            orderedSelection: true,
          });
    if (result.canceled) return;
    const added = result.assets.slice(0, room).map((asset) => ({ key: `new-${nextKey++}`, uri: asset.uri, caption: "" }));
    if (result.assets.length > added.length) {
      onMessage(`An heirloom can have up to ${MAX_EXTRA_PHOTOS} extra photos, so only ${added.length} were added.`);
    }
    onPendingChange([...pending, ...added]);
  }

  return (
    <View style={styles.container}>
      {saved.map((photo) => (
        <PhotoRow
          key={photo.id}
          uri={photo.url}
          caption={captions[photo.id] ?? photo.caption ?? ""}
          onCaption={(caption) => onCaptionChange?.(photo.id, caption)}
          onRemove={() => onRemoveSaved?.(photo)}
          disabled={disabled}
        />
      ))}
      {pending.map((photo) => (
        <PhotoRow
          key={photo.key}
          uri={photo.uri}
          caption={photo.caption}
          onCaption={(caption) => onPendingChange(pending.map((p) => (p.key === photo.key ? { ...p, caption } : p)))}
          onRemove={() => onPendingChange(pending.filter((p) => p.key !== photo.key))}
          disabled={disabled}
          isNew
        />
      ))}

      {room > 0 ? (
        <View style={styles.links}>
          <AppText muted>{hasAny ? "Add more photos:" : "Add photos:"}</AppText>
          <LinkButton title="Take photo" onPress={() => void add("camera")} disabled={disabled} />
          <LinkButton title="Choose photos" onPress={() => void add("library")} disabled={disabled} />
        </View>
      ) : (
        <AppText muted>That's the most extra photos an heirloom can have ({MAX_EXTRA_PHOTOS}).</AppText>
      )}
    </View>
  );
}

function LinkButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" hitSlop={10}>
      <AppText style={[styles.link, disabled && styles.disabled]}>{title}</AppText>
    </Pressable>
  );
}

function PhotoRow({
  uri,
  caption,
  onCaption,
  onRemove,
  disabled,
  isNew,
}: {
  uri: string | null;
  caption: string;
  onCaption: (caption: string) => void;
  onRemove: () => void;
  disabled?: boolean;
  isNew?: boolean;
}) {
  return (
    <View style={styles.photoRow}>
      {uri ? <Image source={{ uri }} style={styles.thumb} /> : <View style={[styles.thumb, styles.missing]} />}
      <View style={styles.flex}>
        <TextInput
          style={styles.input}
          value={caption}
          onChangeText={onCaption}
          placeholder="Caption (optional)"
          placeholderTextColor={COLORS.muted}
          maxLength={MAX_CAPTION_LENGTH}
          editable={!disabled}
          accessibilityLabel="Photo caption, optional"
        />
        <View style={styles.rowLinks}>
          {isNew && <AppText muted style={styles.small}>Saved when you tap Save</AppText>}
          <LinkButton title="Remove" onPress={onRemove} disabled={disabled} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  links: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 16, rowGap: 4 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  disabled: { opacity: 0.4 },
  photoRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  thumb: { width: 72, height: 72, backgroundColor: COLORS.photoBackground, borderRadius: 12 },
  missing: { backgroundColor: COLORS.line },
  flex: { flex: 1, gap: 2 },
  input: { ...inputStyle, paddingVertical: 8 },
  rowLinks: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  small: { fontSize: 15 },
});
