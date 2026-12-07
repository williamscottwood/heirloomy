import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Button, FlatList, Image, RefreshControl, StyleSheet, Text, View } from "react-native";

import { useSession } from "../../ctx";
import { DEV_MENU_TOP_SPACE } from "../../devSpacing";
import { listEntries, type EntryWithPhoto } from "../../lib/entries";
import { supabase } from "../../lib/supabase";

export default function Home() {
  const router = useRouter();
  const { session } = useSession();
  const [entries, setEntries] = useState<EntryWithPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEntries(await listEntries());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load entries.");
    } finally {
      setLoading(false);
    }
  }, []);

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
          <Text>Signed in as {session?.user.email}</Text>
          <Button title="+ New entry" onPress={() => router.push("/new-entry")} />
          {error && <Text>{error}</Text>}
        </View>
      }
      ListEmptyComponent={
        loading ? undefined : (
          <Text style={styles.empty}>No entries yet. Add your first photo.</Text>
        )
      }
      renderItem={({ item }) => <EntryRow entry={item} />}
      ListFooterComponent={
        <View style={styles.footer}>
          <Button title="Sign out" onPress={signOut} />
        </View>
      }
    />
  );
}

function EntryRow({ entry }: { entry: EntryWithPhoto }) {
  return (
    <View style={styles.row}>
      {entry.photoUrl ? (
        <Image source={{ uri: entry.photoUrl }} style={styles.thumb} />
      ) : (
        <View style={[styles.thumb, styles.thumbMissing]} />
      )}
      <View style={styles.rowText}>
        <Text numberOfLines={3}>{entry.description}</Text>
        <Text style={styles.date}>{new Date(entry.created_at).toLocaleString()}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12 },
  header: { gap: 8, marginBottom: 8, marginTop: DEV_MENU_TOP_SPACE },
  empty: { textAlign: "center", color: "#666", paddingVertical: 40 },
  row: { flexDirection: "row", gap: 12 },
  thumb: { width: 72, height: 72, borderRadius: 4 },
  thumbMissing: { backgroundColor: "#ddd" },
  rowText: { flex: 1, gap: 4 },
  date: { color: "#666", fontSize: 12 },
  footer: { marginTop: 24 },
});
