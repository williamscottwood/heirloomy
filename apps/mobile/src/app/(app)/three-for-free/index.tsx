import {
  CHALLENGE_CHECKS,
  CHALLENGE_SLOTS,
  THREE_FOR_FREE,
  type ChallengePick,
  type ChallengeProgress,
  type ChallengeSlot,
} from "@app/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { ImportanceNumber } from "../../../ImportanceNumber";
import { emptyChallengeSlot, loadChallenge } from "../../../lib/entries";
import { ProgressMarks } from "../../../ThreeForFree";
import { AppButton, AppText, COLORS, FONT_SIZE } from "../../../ui";

const SLOT_NAMES: Record<ChallengeSlot, string> = {
  1: "First treasure",
  2: "Second treasure",
  3: "Third treasure",
};

/**
 * The Three for Free challenge: three numbered slots. Each is empty (choose
 * a saved heirloom or add a new one) or shows the pick with its checklist:
 * told why (a recording) and a wish. Those buttons open Edit, whose Save
 * comes back here.
 */
export default function ThreeForFreeScreen() {
  const router = useRouter();
  const [challenge, setChallenge] = useState<ChallengeProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      setChallenge(await loadChallenge({ photos: true }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't load the challenge.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload whenever this screen comes back into view (after choosing,
  // adding, recording or setting a wish).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function swap(slot: ChallengeSlot) {
    Alert.alert("Swap for another?", "This empties the slot. The heirloom stays in your album.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Empty the slot",
        onPress: () => {
          emptyChallengeSlot(slot)
            .then(load)
            .catch((error: unknown) =>
              setMessage(error instanceof Error ? error.message : "Emptying that slot failed. Try again."),
            );
        },
      },
    ]);
  }

  const doneCount = challenge?.doneCount ?? 0;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      <AppText>{THREE_FOR_FREE.pageIntro}</AppText>
      {doneCount >= 3 ? (
        <AppText serif style={styles.finished}>
          {THREE_FOR_FREE.finished}
        </AppText>
      ) : (
        <ProgressMarks done={doneCount} />
      )}
      {message && <AppText style={styles.error}>{message}</AppText>}
      {challenge &&
        CHALLENGE_SLOTS.map((slot) => {
          const pick = challenge.picks.find((p) => p.slot === slot);
          return (
            <View key={slot} style={styles.slot}>
              <AppText serif style={styles.slotTitle} accessibilityRole="header">
                <AppText serif style={styles.slotNumber}>
                  {slot}.
                </AppText>{" "}
                {SLOT_NAMES[slot]}
              </AppText>
              {pick ? (
                <FilledSlot
                  pick={pick}
                  onOpen={() => router.push({ pathname: "/entry/[id]", params: { id: pick.entryId } })}
                  onRecord={() => router.push({ pathname: "/entry/[id]/edit", params: { id: pick.entryId } })}
                  onWish={() =>
                    router.push({ pathname: "/entry/[id]/edit", params: { id: pick.entryId, wish: "open" } })
                  }
                  onSwap={() => swap(slot)}
                />
              ) : (
                <View style={styles.empty}>
                  <AppButton
                    title="Choose from your heirlooms"
                    onPress={() => router.push({ pathname: "/three-for-free/choose", params: { slot: String(slot) } })}
                  />
                  <Pressable
                    onPress={() => router.push({ pathname: "/new-entry", params: { pick: String(slot) } })}
                    accessibilityRole="button"
                    hitSlop={10}
                  >
                    <AppText style={styles.link}>+ Add a new one</AppText>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
    </ScrollView>
  );
}

function FilledSlot({
  pick,
  onOpen,
  onRecord,
  onWish,
  onSwap,
}: {
  pick: ChallengePick;
  onOpen: () => void;
  onRecord: () => void;
  onWish: () => void;
  onSwap: () => void;
}) {
  return (
    <View style={styles.filled}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityHint="Opens this heirloom" style={styles.pickRow}>
        <View>
          {pick.photoUrl ? (
            <Image source={{ uri: pick.photoUrl }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={[styles.photo, styles.photoMissing]} />
          )}
          <ImportanceNumber importance={pick.importance} smallest={12} largest={20} style={styles.number} />
        </View>
        <AppText serif style={styles.pickTitle} numberOfLines={3}>
          {pick.title ?? pick.description}
        </AppText>
      </Pressable>
      <Check done={pick.toldWhy} doneText={CHALLENGE_CHECKS.toldWhy.done} todoText={CHALLENGE_CHECKS.toldWhy.todo} onPress={onRecord} />
      <Check done={pick.hasWish} doneText={CHALLENGE_CHECKS.hasWish.done} todoText={CHALLENGE_CHECKS.hasWish.todo} onPress={onWish} />
      <Pressable onPress={onSwap} accessibilityRole="button" hitSlop={10} style={styles.swap}>
        <AppText style={styles.smallLink}>Swap for another</AppText>
      </Pressable>
    </View>
  );
}

function Check({
  done,
  doneText,
  todoText,
  onPress,
}: {
  done: boolean;
  doneText: string;
  todoText: string;
  onPress: () => void;
}) {
  if (!done) {
    return <AppButton title={todoText} onPress={onPress} color={COLORS.secondary} />;
  }
  return (
    <View style={styles.check} accessible accessibilityLabel={`${doneText}, done`}>
      {/* A tick drawn with two bars (no icon library). */}
      <View style={styles.tick}>
        <View style={[styles.tickBar, styles.tickShort]} />
        <View style={[styles.tickBar, styles.tickLong]} />
      </View>
      <AppText>{doneText}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14, padding: 16, paddingBottom: 40 },
  finished: { fontSize: FONT_SIZE.title, fontWeight: "600", color: COLORS.accent },
  error: { color: COLORS.danger },
  slot: {
    gap: 10,
    padding: 12,
    backgroundColor: COLORS.print,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 3,
  },
  slotTitle: { fontSize: FONT_SIZE.title, fontWeight: "600" },
  slotNumber: { fontSize: FONT_SIZE.title, fontWeight: "600", color: COLORS.accent },
  empty: {
    gap: 12,
    padding: 12,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: COLORS.line,
    borderRadius: 3,
  },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  smallLink: { color: COLORS.accent, textDecorationLine: "underline", fontSize: FONT_SIZE.small },
  filled: { gap: 10 },
  pickRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  photo: { width: 110, height: 110, backgroundColor: COLORS.photoBackground, borderWidth: 1, borderColor: COLORS.line },
  photoMissing: { borderStyle: "dashed" },
  number: { position: "absolute", left: 4, top: 4 },
  pickTitle: { flex: 1, fontSize: FONT_SIZE.title, fontWeight: "600" },
  check: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  tick: { width: 24, height: 24 },
  tickBar: { position: "absolute", height: 4, borderRadius: 2, backgroundColor: COLORS.accent },
  tickShort: { width: 10, left: 2, top: 13, transform: [{ rotate: "45deg" }] },
  tickLong: { width: 18, left: 7, top: 10, transform: [{ rotate: "-50deg" }] },
  swap: { alignSelf: "flex-start", paddingVertical: 4 },
});
