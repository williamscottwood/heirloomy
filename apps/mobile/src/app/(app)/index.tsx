import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { useSession } from "../../ctx";
import { DEV_MENU_TOP_SPACE } from "../../devSpacing";
import { listEntries, type EntryWithPhoto } from "../../lib/entries";
import { supabase } from "../../lib/supabase";
import { PlayAllButton } from "../../PlayAllButton";
import { AppButton, AppText, COLORS, FONT_SIZE, inputStyle } from "../../ui";

const COLUMNS = 2;
const LIST_PADDING = 16;
const GAP = 12;

export default function Home() {
  const router = useRouter();
  const { session } = useSession();
  // Fixed tile width so a lone last photo stays the same size as the others.
  const { width: screenWidth } = useWindowDimensions();
  const tileWidth = (screenWidth - LIST_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS;
  const [entries, setEntries] = useState<EntryWithPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // What's typed in the box vs. the search actually applied to the list.
  // The list only changes when the user taps Search, not on every keystroke.
  const [searchText, setSearchText] = useState("");
  const [activeSearch, setActiveSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEntries(await listEntries({ search: activeSearch }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load entries.");
    } finally {
      setLoading(false);
    }
  }, [activeSearch]);

  function runSearch() {
    setActiveSearch(searchText.trim());
  }

  function clearSearch() {
    setSearchText("");
    setActiveSearch("");
  }

  // Reload whenever this screen comes into view, e.g. after saving an entry.
  // This also refreshes the signed photo URLs, which expire after 10 minutes.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function signOut() {
    // "local" signs out this device only; the default ("global") would sign
    // the user out everywhere, including the website.
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) {
      setError(signOutError.message);
    }
  }

  return (
    <>
    {/* A small Sign out link at the top right of the header. */}
    <Stack.Screen
      options={{
        headerRight: () => (
          <Pressable
            onPress={() => void signOut()}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            hitSlop={12}
          >
            <AppText style={styles.signOutLink}>Sign out</AppText>
          </Pressable>
        ),
      }}
    />
    <FlatList
      data={entries}
      keyExtractor={(entry) => entry.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText muted>Signed in as {session?.user.email}</AppText>
          <AppButton title="+ New entry" onPress={() => router.push("/new-entry")} />

          <TextInput
            style={styles.searchInput}
            placeholder="Search descriptions"
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={runSearch}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search descriptions"
          />
          <View style={styles.searchButtons}>
            <View style={styles.flex}>
              <AppButton title="Search" onPress={runSearch} disabled={!searchText.trim()} />
            </View>
            {/* !! because a bare "" here would crash React Native. */}
            {!!(activeSearch || searchText) && (
              <View style={styles.flex}>
                <AppButton title="Clear" color={COLORS.secondary} onPress={clearSearch} />
              </View>
            )}
          </View>
          {!!activeSearch && !loading && entries.length > 0 && (
            <AppText muted>
              {`${entries.length === 1 ? "1 entry matches" : `${entries.length} entries match`} “${activeSearch}”`}
            </AppText>
          )}

          {error && <AppText>{error}</AppText>}
        </View>
      }
      ListEmptyComponent={
        loading ? undefined : (
          <AppText style={styles.empty}>
            {activeSearch
              ? `No entries match “${activeSearch}”. Try a different word, or tap Clear.`
              : "No entries yet. Add your first photo."}
          </AppText>
        )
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

/**
 * One photo in the grid. Tapping the tile opens the entry; the round button
 * on the photo (only when it has recordings) plays them without opening it.
 */
function EntryTile({
  entry,
  width,
  onPress,
}: {
  entry: EntryWithPhoto;
  width: number;
  onPress: () => void;
}) {
  const sources = entry.recordings.flatMap((r) => (r.audioUrl ? [r.audioUrl] : []));
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width }, pressed && styles.tilePressed]}
      accessibilityRole="button"
      accessibilityHint="Opens the entry to edit or delete it"
    >
      <View>
        {entry.photoUrl ? (
          <Image source={{ uri: entry.photoUrl }} style={styles.photo} resizeMode="cover" />
        ) : (
          <View style={[styles.photo, styles.photoMissing]} />
        )}
        <PlayAllButton sources={sources} size={44} style={styles.playOnPhoto} />
      </View>
      <AppText serif numberOfLines={2}>
        {entry.description}
      </AppText>
      <AppText muted>{new Date(entry.created_at).toLocaleDateString()}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: LIST_PADDING, gap: 12 },
  header: { gap: 8, marginBottom: 8, marginTop: DEV_MENU_TOP_SPACE },
  empty: { textAlign: "center", paddingVertical: 40 },
  flex: { flex: 1 },
  searchInput: { ...inputStyle, marginTop: 8 },
  searchButtons: { flexDirection: "row", gap: 8 },
  signOutLink: {
    fontSize: FONT_SIZE.small,
    color: COLORS.accent,
    textDecorationLine: "underline",
  },
  // Two photos per row, each like a small print: white border, a little
  // deeper at the bottom, soft shadow, caption below.
  columns: { gap: GAP },
  tile: {
    gap: 4,
    marginBottom: 8,
    padding: 6,
    paddingBottom: 10,
    backgroundColor: COLORS.print,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 3,
    shadowColor: COLORS.ink,
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  tilePressed: { opacity: 0.6 },
  photo: { width: "100%", aspectRatio: 1, backgroundColor: COLORS.photoBackground },
  photoMissing: { backgroundColor: COLORS.line },
  playOnPhoto: { position: "absolute", right: 8, bottom: 8 },
});
