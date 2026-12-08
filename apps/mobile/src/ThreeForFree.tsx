import { THREE_FOR_FREE } from "@app/shared";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppButton, AppText, COLORS, FONT_SIZE } from "./ui";

/**
 * The "Three for Free" challenge card on the home screen: how far along it
 * is and a button to the challenge screen; Details opens a dialog explaining
 * it. The X hides it until the app is opened again (deliberately not
 * remembered).
 */
export function ThreeForFree({
  picked,
  done,
  onOpen,
}: {
  /** How many slots are filled (0 to 3). */
  picked: number;
  /** How many picks are told and wished for (0 to 3). */
  done: number;
  onOpen: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  if (closed) {
    return null;
  }

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setClosed(true)}
        accessibilityRole="button"
        accessibilityLabel="Close the Three for Free challenge"
        hitSlop={8}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
      >
        {/* An X drawn with two crossed bars (no icon library). */}
        <View style={[styles.closeBar, styles.closeBarA]} />
        <View style={[styles.closeBar, styles.closeBarB]} />
      </Pressable>
      <AppText style={styles.eyebrow}>CHALLENGE</AppText>
      <AppText serif style={styles.title}>
        {THREE_FOR_FREE.title}
      </AppText>
      {done >= 3 ? (
        <AppText>{THREE_FOR_FREE.finished}</AppText>
      ) : picked === 0 ? (
        <AppText>{THREE_FOR_FREE.teaser}</AppText>
      ) : (
        <ProgressMarks done={done} />
      )}
      <View style={styles.actions}>
        <AppButton
          title={done >= 3 ? THREE_FOR_FREE.view : picked === 0 ? THREE_FOR_FREE.start : THREE_FOR_FREE.continue}
          onPress={onOpen}
        />
      </View>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" hitSlop={10}>
        <AppText style={styles.link}>{THREE_FOR_FREE.detailsButton}</AppText>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog} accessibilityViewIsModal>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              <AppText serif style={styles.dialogTitle} accessibilityRole="header">
                The {THREE_FOR_FREE.title} challenge
              </AppText>
              <AppText>{THREE_FOR_FREE.intro}</AppText>
              {THREE_FOR_FREE.steps.map((step, index) => (
                <View key={step} style={styles.step}>
                  <AppText style={styles.stepNumber}>{index + 1}.</AppText>
                  <AppText style={styles.flex}>{step}</AppText>
                </View>
              ))}
              <AppButton title={THREE_FOR_FREE.close} onPress={() => setOpen(false)} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** "2 of 3 done" with three small marks, filled for each one done. */
export function ProgressMarks({ done }: { done: number }) {
  return (
    <View style={styles.progress} accessible accessibilityLabel={`${done} of 3 done`}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.mark, i < done && styles.markDone]} />
      ))}
      <AppText style={styles.progressText}>{done} of 3 done</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { marginTop: 6 },
  progress: { flexDirection: "row", alignItems: "center", gap: 4 },
  mark: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: COLORS.accent },
  markDone: { backgroundColor: COLORS.accent },
  progressText: { fontWeight: "700", marginLeft: 6 },
  card: {
    gap: 2,
    padding: 12,
    paddingRight: 48,
    backgroundColor: COLORS.print,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderTopWidth: 4,
    borderTopColor: COLORS.accent,
    borderRadius: 3,
  },
  close: {
    position: "absolute",
    right: 2,
    top: 2,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  closeBar: { position: "absolute", width: 20, height: 3, borderRadius: 2, backgroundColor: COLORS.muted },
  closeBarA: { transform: [{ rotate: "45deg" }] },
  closeBarB: { transform: [{ rotate: "-45deg" }] },
  pressed: { opacity: 0.5 },
  eyebrow: { fontSize: 14, fontWeight: "700", letterSpacing: 2, color: COLORS.accent },
  title: { fontSize: FONT_SIZE.title, fontWeight: "600" },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(51, 37, 26, 0.55)",
  },
  dialog: {
    maxHeight: "90%",
    backgroundColor: COLORS.print,
    borderRadius: 6,
    borderTopWidth: 4,
    borderTopColor: COLORS.accent,
  },
  dialogContent: { gap: 12, padding: 20 },
  dialogTitle: { fontSize: 24, fontWeight: "600" },
  step: { flexDirection: "row", gap: 8 },
  stepNumber: { fontWeight: "700", color: COLORS.accent },
  flex: { flex: 1 },
});
