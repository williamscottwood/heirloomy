import { Pressable, StyleSheet, Text, View } from "react-native";

import { AppText, COLORS, FONT_SIZE } from "./ui";

/**
 * A label and a row of compact tap buttons, one of which is chosen (filled).
 * Used for Sort and Show on the home screen. Buttons show the `short`
 * wording so the row fits on one line; screen readers hear the full label.
 */
export function ChoiceRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; short: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText muted style={styles.label}>
        {label}
      </AppText>
      {options.map((option) => {
        const chosen = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: chosen }}
            hitSlop={{ top: 4, bottom: 4 }}
            style={({ pressed }) => [styles.chip, chosen && styles.chipChosen, pressed && styles.pressed]}
          >
            <Text style={[styles.chipText, chosen && styles.chipTextChosen]}>{option.short}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wrap stays only as a fallback for very large phone text sizes.
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  label: { minWidth: 44 },
  chip: {
    minHeight: 38,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.surface,
  },
  chipChosen: { backgroundColor: COLORS.accent },
  chipText: { fontSize: FONT_SIZE.small, color: COLORS.accent, fontWeight: "700" },
  chipTextChosen: { color: COLORS.onAccent },
  pressed: { opacity: 0.7 },
});
