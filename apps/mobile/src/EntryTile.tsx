import { ownerRecordings } from "@app/shared";
import { Image, Pressable, StyleSheet, View } from "react-native";

import { ImportanceNumber } from "./ImportanceNumber";
import type { EntryWithPhoto } from "./lib/entries";
import { PlayAllButton } from "./PlayAllButton";
import { SeeMoreText } from "./SeeMoreText";
import { AppText, COLORS } from "./ui";
import { WishBadge } from "./WishBadge";

/**
 * One photo in the grid. Tapping the tile opens the entry; the round button
 * on the photo (only when it has recordings) plays them without opening it,
 * and the gift box (only when it has a wish) shows the wish in a pop-up.
 */
export function EntryTile({
  entry,
  width,
  onPress,
}: {
  entry: EntryWithPhoto;
  width: number;
  onPress: () => void;
}) {
  // The owner's own telling; relatives' memories are on the item's screen.
  const sources = ownerRecordings(entry).flatMap((r) => (r.audioUrl ? [r.audioUrl] : []));
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width }, pressed && styles.tilePressed]}
      accessibilityRole="button"
      accessibilityHint="Opens this heirloom"
    >
      <View>
        {entry.photoUrl ? (
          <Image source={{ uri: entry.photoUrl }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, styles.photoMissing]} />
        )}
        {/* Importance: just the number, bigger and bolder the more it matters. */}
        <ImportanceNumber importance={entry.importance} style={styles.numberOnPhoto} />
        <WishBadge wish={entry.wish} title={entry.title} style={styles.wishOnPhoto} />
        <PlayAllButton sources={sources} size={44} style={styles.playOnPhoto} />
      </View>
      {!!entry.title && (
        <AppText style={styles.tileTitle}>
          {entry.title}
        </AppText>
      )}
      <SeeMoreText text={entry.description} />
      <AppText muted>{new Date(entry.created_at).toLocaleDateString()}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Each photo on a white card with soft corners and a light shadow, the
  // title and story below.
  tile: {
    gap: 2,
    marginBottom: 4,
    padding: 6,
    paddingBottom: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 12,
    shadowColor: COLORS.ink,
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  tilePressed: { opacity: 0.6 },
  tileTitle: { fontWeight: "700" },
  photo: { width: "100%", aspectRatio: 1, borderRadius: 8, backgroundColor: COLORS.photoBackground },
  photoMissing: { backgroundColor: COLORS.line },
  playOnPhoto: { position: "absolute", right: 8, bottom: 8 },
  wishOnPhoto: { position: "absolute", right: 8, top: 8 },
  numberOnPhoto: { position: "absolute", left: 6, top: 6 },
});
