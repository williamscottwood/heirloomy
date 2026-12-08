import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppButton, AppText, COLORS } from "./ui";

export type GalleryPhoto = { url: string | null; caption: string | null };

/**
 * A row of small thumbnails (extra photos of an heirloom). Tapping one opens
 * it full screen with its caption, Previous / Next and Close. Renders
 * nothing when there are no photos.
 */
export function PhotoGallery({ photos }: { photos: GalleryPhoto[] }) {
  const [openAt, setOpenAt] = useState<number | null>(null);

  if (photos.length === 0) {
    return null;
  }
  const current = openAt === null ? null : photos[Math.min(openAt, photos.length - 1)];
  const step = (by: number) => setOpenAt((at) => ((at ?? 0) + by + photos.length) % photos.length);

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {photos.map((photo, at) => (
          <Pressable
            key={at}
            onPress={() => setOpenAt(at)}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Open photo ${at + 1} of ${photos.length}${photo.caption ? `: ${photo.caption}` : ""}`}
            style={({ pressed }) => [styles.thumbFrame, pressed && styles.pressed]}
          >
            {photo.url ? (
              <Image source={{ uri: photo.url }} style={styles.thumb} />
            ) : (
              <View style={[styles.thumb, styles.missing]} />
            )}
          </Pressable>
        ))}
      </ScrollView>

      <Modal visible={openAt !== null} animationType="fade" onRequestClose={() => setOpenAt(null)}>
        <SafeAreaView style={styles.viewer}>
          <View style={styles.viewerBody}>
            {current?.url ? (
              <Image source={{ uri: current.url }} style={styles.large} resizeMode="contain" />
            ) : (
              <View style={[styles.large, styles.missing]} />
            )}
            {!!current?.caption && (
              <AppText serif style={styles.caption}>
                {current.caption}
              </AppText>
            )}
          </View>
          <View style={styles.controls}>
            {photos.length > 1 && (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <AppButton title="← Previous" color={COLORS.secondary} onPress={() => step(-1)} />
                </View>
                <AppText muted>
                  {(openAt ?? 0) + 1} of {photos.length}
                </AppText>
                <View style={styles.flex}>
                  <AppButton title="Next →" color={COLORS.secondary} onPress={() => step(1)} />
                </View>
              </View>
            )}
            <AppButton title="Close" onPress={() => setOpenAt(null)} />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { gap: 10, paddingVertical: 2 },
  thumbFrame: {
    padding: 3,
    backgroundColor: COLORS.print,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 3,
  },
  thumb: { width: 80, height: 80, backgroundColor: COLORS.photoBackground },
  missing: { backgroundColor: COLORS.line },
  pressed: { opacity: 0.6 },
  viewer: { flex: 1, backgroundColor: COLORS.paper },
  viewerBody: { flex: 1, padding: 12, gap: 10, justifyContent: "center" },
  large: { width: "100%", flex: 1 },
  caption: { fontSize: 22, textAlign: "center" },
  controls: { gap: 10, padding: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  flex: { flex: 1 },
});
