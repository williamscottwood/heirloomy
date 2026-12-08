import { albumTitle, type AlbumMember } from "@app/shared";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, useWindowDimensions, View } from "react-native";

import { useSession } from "../../../ctx";
import { EntryTile } from "../../../EntryTile";
import { endMembership, familyAlbums, listEntries, type EntryWithPhoto } from "../../../lib/entries";
import { AppText, COLORS, FONT_SIZE } from "../../../ui";

const COLUMNS = 2;
const LIST_PADDING = 16;
const GAP = 10;

/**
 * A family album shared with the signed-in user, read-only: the owner's
 * heirlooms, most important first. Tapping one opens its Heirloom screen
 * (no Edit there for family). "Leave this album" at the bottom.
 */
export default function FamilyAlbumScreen() {
  const router = useRouter();
  const { session } = useSession();
  const userId = session?.user.id;
  const { ownerId } = useLocalSearchParams<{ ownerId: string }>();
  const { width: screenWidth } = useWindowDimensions();
  const tileWidth = (screenWidth - LIST_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
  const [album, setAlbum] = useState<AlbumMember | null>(null);
  const [entries, setEntries] = useState<EntryWithPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setMessage(null);
    try {
      const albums = await familyAlbums(userId);
      const found = albums.find((a) => a.ownerId === ownerId) ?? null;
      setAlbum(found);
      if (!found) {
        setEntries([]);
        setMessage("This album isn't shared with you any more.");
        return;
      }
      setEntries(await listEntries({ ownerId, sort: "importance" }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't load this album.");
    } finally {
      setLoading(false);
    }
  }, [userId, ownerId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function confirmLeave() {
    if (!album || !userId) return;
    Alert.alert(`Leave ${albumTitle(album.ownerName)}?`, "You'd need a new invite to see it again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () => {
          endMembership({ ownerId: album.ownerId, memberId: userId })
            .then(() => router.back())
            .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "That didn't work."));
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: album ? albumTitle(album.ownerName) : "Family album" }} />
      <FlatList
        data={entries}
        keyExtractor={(entry) => entry.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText style={styles.eyebrow}>SHARED WITH YOU</AppText>
            {album && (
              <AppText muted>
                {entries.length} {entries.length === 1 ? "heirloom" : "heirlooms"}, most important first. Only{" "}
                {album.ownerName} can change them.
              </AppText>
            )}
            {message && <AppText>{message}</AppText>}
          </View>
        }
        ListEmptyComponent={
          loading || !album ? undefined : (
            <AppText style={styles.empty}>{album.ownerName} hasn’t saved any heirlooms yet.</AppText>
          )
        }
        ListFooterComponent={
          album ? (
            <Pressable onPress={confirmLeave} accessibilityRole="button" hitSlop={10} style={styles.leave}>
              <AppText style={styles.link}>Leave this album</AppText>
            </Pressable>
          ) : undefined
        }
        numColumns={COLUMNS}
        columnWrapperStyle={styles.columns}
        renderItem={({ item }) => (
          <EntryTile
            entry={item}
            width={tileWidth}
            onPress={() => router.push({ pathname: "/entry/[id]", params: { id: item.id } })}
          />
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: LIST_PADDING, gap: 10 },
  header: { gap: 6, marginBottom: 6 },
  eyebrow: { fontSize: 14, fontWeight: "700", letterSpacing: 2, color: COLORS.accent },
  empty: { textAlign: "center", paddingVertical: 40 },
  columns: { gap: GAP },
  leave: { alignSelf: "flex-start", marginTop: 16 },
  link: { color: COLORS.accent, textDecorationLine: "underline", fontSize: FONT_SIZE.small, paddingVertical: 4 },
});
