import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";

import { useSession } from "../../ctx";
import { DEV_MENU_TOP_SPACE } from "../../devSpacing";
import { listEntries, type EntryWithPhoto } from "../../lib/entries";
import { supabase } from "../../lib/supabase";
import { AppButton, AppText } from "../../ui";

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
          <AppText>Signed in as {session?.user.email}</AppText>
          <AppButton title="+ New entry" onPress={() => router.push("/new-entry")} />
          {error && <AppText>{error}</AppText>}
        </View>
      }
      ListEmptyComponent={
        loading ? undefined : (
          <AppText style={styles.empty}>No entries yet. Add your first photo.</AppText>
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
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 12 },
  header: { gap: 8, marginBottom: 8, marginTop: DEV_MENU_TOP_SPACE },
  empty: { textAlign: "center", paddingVertical: 40 },
  // Photos span the full width so they are easy to see; text sits below.
  row: { gap: 8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#ddd" },
  rowPressed: { opacity: 0.6 },
  thumb: { width: "100%", aspectRatio: 1, borderRadius: 6, backgroundColor: "#eee" },
  thumbMissing: { backgroundColor: "#ddd" },
  rowText: { gap: 4 },
  footer: { marginTop: 24 },
});
