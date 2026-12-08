import { MAX_RECIPIENT_LENGTH, MAX_WISH_NOTE_LENGTH, WISH_ACTIONS, type Wish, newWish } from "@app/shared";
import { useState } from "react";
import { Pressable, StyleSheet, Switch, TextInput, View } from "react-native";

import { AppText, COLORS, FONT_SIZE, SERIF, inputStyle } from "./ui";

/**
 * "+ Add a wish" on the New entry and Edit screens: what should happen to
 * it (four large choices), who should have it, and an optional note. Saved
 * with the screen's Save button. Already open when the entry has a wish.
 */
export function WishFields({
  wish,
  onChange,
  disabled,
  startOpen = false,
}: {
  wish: Wish | null;
  onChange: (wish: Wish | null) => void;
  disabled?: boolean;
  /** Open even without a wish (e.g. "Add a wish" from Three for Free). */
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(() => startOpen || wish !== null);

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" hitSlop={10} style={styles.start}>
        <AppText style={styles.link}>+ Add a wish</AppText>
      </Pressable>
    );
  }

  return (
    <View style={styles.box}>
      <AppText serif style={styles.heading} accessibilityRole="header">
        Your wish for it
      </AppText>
      <AppText muted>What should happen to it one day?</AppText>
      <View accessibilityRole="radiogroup" style={styles.choices}>
        {WISH_ACTIONS.map((choice) => {
          const chosen = wish?.action === choice.value;
          return (
            <Pressable
              key={choice.value}
              onPress={() => onChange(wish ? { ...wish, action: choice.value } : newWish(choice.value))}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              style={({ pressed }) => [styles.choice, chosen && styles.choiceChosen, pressed && styles.pressed]}
            >
              <AppText style={[styles.choiceText, chosen && styles.choiceTextChosen]}>{choice.label}</AppText>
            </Pressable>
          );
        })}
      </View>

      {wish && (
        <>
          <AppText muted>Who should have it? (optional)</AppText>
          <TextInput
            style={styles.input}
            value={wish.recipient ?? ""}
            onChangeText={(recipient) => onChange({ ...wish, recipient })}
            placeholder="e.g. Sarah, my granddaughter"
            placeholderTextColor={COLORS.muted}
            maxLength={MAX_RECIPIENT_LENGTH}
            editable={!disabled}
            accessibilityLabel="Who should have it, optional"
          />
          <AppText muted>A note (optional)</AppText>
          <TextInput
            style={[styles.input, styles.note]}
            value={wish.note ?? ""}
            onChangeText={(note) => onChange({ ...wish, note })}
            placeholder="e.g. She always admired it at Christmas."
            placeholderTextColor={COLORS.muted}
            maxLength={MAX_WISH_NOTE_LENGTH}
            editable={!disabled}
            multiline
            accessibilityLabel="A note, optional"
          />
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <AppText>Let family see this wish</AppText>
              <AppText muted style={styles.small}>
                Only relatives you share your album with. Off: only you see it.
              </AppText>
            </View>
            <Switch
              value={wish.family_can_see}
              onValueChange={(family_can_see) => onChange({ ...wish, family_can_see })}
              disabled={disabled}
              trackColor={{ true: COLORS.accent, false: COLORS.line }}
              accessibilityLabel="Let family see this wish"
            />
          </View>
        </>
      )}

      <Pressable
        onPress={() => {
          onChange(null);
          setOpen(false);
        }}
        disabled={disabled}
        accessibilityRole="button"
        hitSlop={10}
        style={styles.start}
      >
        <AppText style={[styles.link, styles.small]}>{wish ? "Remove wish" : "Cancel"}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: "flex-start" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  flex: { flex: 1 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  small: { fontSize: FONT_SIZE.small },
  box: { gap: 6, borderLeftWidth: 4, borderLeftColor: COLORS.accent, paddingLeft: 12 },
  heading: { fontSize: FONT_SIZE.title, fontWeight: "600" },
  choices: { gap: 8 },
  choice: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.print,
  },
  choiceChosen: { backgroundColor: COLORS.accent },
  choiceText: { color: COLORS.accent, fontWeight: "600" },
  choiceTextChosen: { color: COLORS.onAccent },
  pressed: { opacity: 0.7 },
  input: { ...inputStyle, paddingVertical: 10 },
  note: { minHeight: 70, textAlignVertical: "top", fontFamily: SERIF },
});
