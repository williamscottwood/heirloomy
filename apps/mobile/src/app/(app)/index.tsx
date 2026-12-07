import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { useSession } from "../../ctx";
import { DEV_MENU_TOP_SPACE } from "../../devSpacing";
import { listEntries, type EntryWithPhoto } from "../../lib/entries";
import { supabase } from "../../lib/supabase";
import { AppButton, AppText, FONT_SIZE } from "../../ui";

export default function Home() {
  const router = useRouter();
  const { session } = useSession();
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
      setEntries(await listEntries(activeSearch));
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
    <FlatList
      data={entries}
      keyExtractor={(entry) => entry.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText>Signed in as {session?.user.email}</AppText>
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
                <AppButton title="Clear" color="#555" onPress={clearSearch} />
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
      renderItem={({ item }) => (
        <EntryRow
          entry={item}
          onPress={() => router.push({ pathname: "/entry/[id]", params: { id: item.id } })}
        />
      )}
      ListFooterComponent={
        <View style={styles.footer}>
          <AppButton title="Sign out" color="#555" onPress={signOut} />
        </View>
      }
    />
  );
}

function EntryRow({ entry, onPress }: { entry: EntryWithPhoto; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityHint="Opens the entry to edit or delete it"
    >
      {entry.photoUrl ? (
        <Image source={{ uri: entry.photoUrl }} style={styles.thumb} resizeMode="contain" />
      ) : (
        <View style={[styles.thumb, styles.thumbMissing]} />
      )}
      <View style={styles.rowText}>
        <AppText numberOfLines={3}>{entry.description}</AppText>
        <AppText muted>{new Date(entry.created_at).toLocaleString()}</AppText>
        {entry.recordings.length > 0 && (
          <AppText muted>
            {entry.recordings.length === 1
              ? "Has a voice recording"
              : `Has ${entry.recordings.length} voice recordings`}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12 },
  header: { gap: 8, marginBottom: 8, marginTop: DEV_MENU_TOP_SPACE },
  empty: { textAlign: "center", paddingVertical: 40 },
  flex: { flex: 1 },
  searchInput: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#999",
    borderRadius: 6,
    padding: 12,
    fontSize: FONT_SIZE.input,
  },
  searchButtons: { flexDirection: "row", gap: 8 },
  // Photos span the full width so they are easy to see; text sits below.
  row: { gap: 8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#ddd" },
  rowPressed: { opacity: 0.6 },
  thumb: { width: "100%", aspectRatio: 1, borderRadius: 6, backgroundColor: "#eee" },
  thumbMissing: { backgroundColor: "#ddd" },
  rowText: { gap: 4 },
  footer: { marginTop: 24 },
});
