import {
  DEFAULT_SORT,
  FILTER_OPTIONS,
  SORT_OPTIONS,
  type EntrySort,
  type ImportanceFilter,
} from "@app/shared";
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

import { ChoiceRow } from "../../ChoiceRow";
import { useSession } from "../../ctx";
import { ImportanceNumber } from "../../ImportanceNumber";
import { countAllEntries, listEntries, loadChallenge, type EntryWithPhoto } from "../../lib/entries";
import { supabase } from "../../lib/supabase";
import { PlayAllButton } from "../../PlayAllButton";
import { SeeMoreText } from "../../SeeMoreText";
import { ThreeForFree } from "../../ThreeForFree";
import { AppButton, AppText, COLORS, FONT_SIZE, inputStyle } from "../../ui";

const COLUMNS = 2;
const LIST_PADDING = 16;
const GAP = 10;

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
  // Opens most important first, nothing filtered out.
  const [sort, setSort] = useState<EntrySort>(DEFAULT_SORT);
  const [filter, setFilter] = useState<ImportanceFilter>("all");
  // Everything saved, whatever the search or filter; null until known.
  const [total, setTotal] = useState<number | null>(null);
  const [challenge, setChallenge] = useState({ picked: 0, done: 0 });

  const userId = session?.user.id;

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      // The total is a nice-to-have: if counting fails, the line is left out.
      const totalPromise = countAllEntries(userId).catch(() => null);
      // The challenge card shows "not started" if its progress fails to load.
      const challengePromise = loadChallenge().catch(() => null);
      setEntries(await listEntries({ ownerId: userId, search: activeSearch, sort, filter }));
      setTotal(await totalPromise);
      const progress = await challengePromise;
      setChallenge({ picked: progress?.picks.length ?? 0, done: progress?.doneCount ?? 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load entries.");
    } finally {
      setLoading(false);
    }
  }, [userId, activeSearch, sort, filter]);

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
          {total !== null && (
            <AppText serif style={styles.count} accessibilityRole="header">
              <AppText serif style={styles.countNumber}>
                {total}
              </AppText>
              {total === 1 ? " heirloom saved" : " heirlooms saved"}
            </AppText>
          )}
          <AppText muted>Signed in as {session?.user.email}</AppText>
          <ThreeForFree
            picked={challenge.picked}
            done={challenge.done}
            onOpen={() => router.push("/three-for-free")}
          />
          <AppButton title="+ New entry" onPress={() => router.push("/new-entry")} />

          {/* Search box and one button on a single line. The button is Clear
              once a search is showing and the box hasn't changed since. */}
          <View style={styles.searchRow}>
            <TextInput
              style={[styles.searchInput, styles.flex]}
              placeholder="Search"
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={runSearch}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Search descriptions"
            />
            {activeSearch && searchText.trim() === activeSearch ? (
              <AppButton title="Clear" color={COLORS.secondary} onPress={clearSearch} />
            ) : (
              <AppButton title="Search" onPress={runSearch} disabled={!searchText.trim()} />
            )}
          </View>
          <ChoiceRow label="Sort" options={SORT_OPTIONS} value={sort} onChange={setSort} />
          <ChoiceRow label="Show" options={FILTER_OPTIONS} value={filter} onChange={setFilter} />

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
              : filter === "unrated"
                ? "Every entry has a rating."
                : filter !== "all"
                  ? "No entries are rated that highly yet. Tap All to see everything."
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
        <PlayAllButton sources={sources} size={44} style={styles.playOnPhoto} />
      </View>
      {!!entry.title && (
        <AppText serif style={styles.tileTitle}>
          {entry.title}
        </AppText>
      )}
      <SeeMoreText text={entry.description} />
      <AppText muted>{new Date(entry.created_at).toLocaleDateString()}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: LIST_PADDING, gap: 10 },
  header: { gap: 6, marginBottom: 6 },
  empty: { textAlign: "center", paddingVertical: 40 },
  count: { fontSize: 24, fontWeight: "600" },
  countNumber: { fontSize: 36, fontWeight: "700", color: COLORS.accent },
  flex: { flex: 1 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  searchInput: { ...inputStyle, paddingVertical: 10 },
  signOutLink: {
    fontSize: FONT_SIZE.small,
    color: COLORS.accent,
    textDecorationLine: "underline",
  },
  // Two photos per row, each like a small print: white border, a little
  // deeper at the bottom, soft shadow, caption below.
  columns: { gap: GAP },
  tile: {
    gap: 2,
    marginBottom: 4,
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
  tileTitle: { fontWeight: "700" },
  photo: { width: "100%", aspectRatio: 1, backgroundColor: COLORS.photoBackground },
  photoMissing: { backgroundColor: COLORS.line },
  playOnPhoto: { position: "absolute", right: 8, bottom: 8 },
  numberOnPhoto: { position: "absolute", left: 6, top: 6 },
});
