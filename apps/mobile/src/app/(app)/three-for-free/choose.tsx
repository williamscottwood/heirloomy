import { parseChallengeSlot } from "@app/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, View } from "react-native";

import { useSession } from "../../../ctx";
import { ImportanceNumber } from "../../../ImportanceNumber";
import { chooseForChallenge, listEntries, loadChallenge, type EntryWithPhoto } from "../../../lib/entries";
import { AppText, COLORS, FONT_SIZE } from "../../../ui";

/**
 * Choosing a saved heirloom for a Three for Free slot (?slot=2). Most
 * important first; ones already picked for another slot are left out.
 * Tapping one puts it in the slot and goes back to the challenge.
 */
export default function ChooseTreasureScreen() {
  const router = useRouter();
  const { session } = useSession();
  const slot = parseChallengeSlot(useLocalSearchParams<{ slot?: string }>().slot);
  const [entries, setEntries] = useState<EntryWithPhoto[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    Promise.all([listEntries({ ownerId: userId, sort: "importance" }), loadChallenge()])
      .then(([all, challenge]) => {
        if (!active) return;
        const pickedElsewhere = new Set(challenge.picks.filter((p) => p.slot !== slot).map((p) => p.entryId));
        setEntries(all.filter((entry) => !pickedElsewhere.has(entry.id)));
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : "Couldn't load your heirlooms.");
      });
    return () => {
      active = false;
    };
  }, [slot, userId]);

  async function choose(entryId: string) {
    if (!slot || !session || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      await chooseForChallenge({ userId: session.user.id, slot, entryId });
      router.back();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Choosing that heirloom failed. Try again.");
      setSaving(false);
    }
  }

  if (!slot) {
    return <AppText style={styles.pad}>That slot doesn’t exist. Go back and try again.</AppText>;
  }

  return (
    <FlatList
      data={entries ?? []}
      keyExtractor={(entry) => entry.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText>Tap the heirloom you want for treasure {slot}. Your most important ones are first.</AppText>
          <Pressable
            onPress={() => router.replace({ pathname: "/new-entry", params: { pick: String(slot) } })}
            accessibilityRole="button"
            hitSlop={10}
          >
            <AppText style={styles.link}>+ Add a new one instead</AppText>
          </Pressable>
          {message && <AppText style={styles.error}>{message}</AppText>}
        </View>
      }
      ListEmptyComponent={
        entries ? <AppText muted>No saved heirlooms to choose from yet. Add a new one instead.</AppText> : undefined
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() => void choose(item.id)}
          disabled={saving}
          accessibilityRole="button"
          accessibilityHint={`Chooses this for treasure ${slot}`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View>
            {item.photoUrl ? (
              <Image source={{ uri: item.photoUrl }} style={styles.photo} resizeMode="cover" />
            ) : (
              <View style={styles.photo} />
            )}
            <ImportanceNumber importance={item.importance} smallest={12} largest={20} style={styles.number} />
          </View>
          <AppText serif style={styles.title} numberOfLines={3}>
            {item.title ?? item.description}
          </AppText>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  pad: { padding: 16 },
  list: { gap: 12, padding: 16, paddingBottom: 40 },
  header: { gap: 10, marginBottom: 4 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  error: { color: COLORS.danger },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    backgroundColor: COLORS.print,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 3,
  },
  pressed: { opacity: 0.6 },
  photo: { width: 90, height: 90, backgroundColor: COLORS.photoBackground },
  number: { position: "absolute", left: 4, top: 4 },
  title: { flex: 1, fontSize: FONT_SIZE.title, fontWeight: "600" },
});
