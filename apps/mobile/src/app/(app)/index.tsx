import {
  DEFAULT_SORT,
  FILTER_OPTIONS,
  PRIVACY_URL,
  SORT_OPTIONS,
  albumTitle,
  sharedHeirloomLabel,
  type AlbumMember,
  type EntrySort,
  type ImportanceFilter,
  type SharedHeirloom,
} from "@app/shared";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { ChoiceRow } from "../../ChoiceRow";
import { EntryTile } from "../../EntryTile";
import { useSession } from "../../ctx";
import { countAllEntries, familyAlbums, listEntries, loadChallenge, sharedHeirlooms, type EntryWithPhoto } from "../../lib/entries";
import { supabase } from "../../lib/supabase";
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
  // Albums relatives have shared with this user; empty if loading fails.
  const [shared, setShared] = useState<AlbumMember[]>([]);
  const [heirlooms, setHeirlooms] = useState<SharedHeirloom[]>([]);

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
      const sharedPromise = familyAlbums(userId).catch(() => []);
      const heirloomsPromise = sharedHeirlooms().catch(() => []);
      setEntries(await listEntries({ ownerId: userId, search: activeSearch, sort, filter }));
      setTotal(await totalPromise);
      const progress = await challengePromise;
      setChallenge({ picked: progress?.picks.length ?? 0, done: progress?.doneCount ?? 0 });
      setShared(await sharedPromise);
      setHeirlooms(await heirloomsPromise);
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
            <AppText style={styles.count} accessibilityRole="header">
              <AppText style={styles.countNumber}>
                {total}
              </AppText>
              {total === 1 ? " heirloom saved" : " heirlooms saved"}
            </AppText>
          )}
          <AppText muted>Signed in as {session?.user.email}</AppText>
          {/* Small links: share your album; open albums shared with you. */}
          <View style={styles.links}>
            <Pressable onPress={() => router.push("/family")} accessibilityRole="button" hitSlop={8}>
              <AppText style={styles.link}>Share with family</AppText>
            </Pressable>
            {shared.map((album) => (
              <Pressable
                key={album.ownerId}
                onPress={() => router.push({ pathname: "/album/[ownerId]", params: { ownerId: album.ownerId } })}
                accessibilityRole="button"
                hitSlop={8}
              >
                <AppText style={styles.link}>{albumTitle(album.ownerName)}</AppText>
              </Pressable>
            ))}
            {heirlooms.map((heirloom) => (
              <Pressable
                key={heirloom.entryId}
                onPress={() => router.push({ pathname: "/entry/[id]", params: { id: heirloom.entryId } })}
                accessibilityRole="button"
                hitSlop={8}
              >
                <AppText style={styles.link}>{sharedHeirloomLabel(heirloom)}</AppText>
              </Pressable>
            ))}
          </View>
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
      ListFooterComponent={
        <View style={[styles.links, styles.footer]}>
          <Pressable onPress={() => void Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={8}>
            <AppText style={styles.link}>Privacy policy</AppText>
          </Pressable>
          <Pressable onPress={() => router.push("/delete-account")} accessibilityRole="button" hitSlop={8}>
            <AppText style={styles.link}>Delete my account</AppText>
          </Pressable>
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

const styles = StyleSheet.create({
  list: { padding: LIST_PADDING, gap: 10 },
  header: { gap: 6, marginBottom: 6 },
  empty: { textAlign: "center", paddingVertical: 40 },
  count: { fontSize: 24, fontWeight: "700" },
  countNumber: { fontSize: 36, fontWeight: "700", color: COLORS.accent },
  flex: { flex: 1 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  searchInput: { ...inputStyle, paddingVertical: 10 },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: 16 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  footer: { justifyContent: "center", marginTop: 24, marginBottom: 16 },
  signOutLink: {
    fontSize: FONT_SIZE.small,
    color: COLORS.accent,
    textDecorationLine: "underline",
  },
  // Two photos per row (see EntryTile).
  columns: { gap: GAP },
});
