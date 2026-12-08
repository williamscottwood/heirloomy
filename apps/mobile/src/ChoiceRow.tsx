import { Pressable, StyleSheet, Text, View } from "react-native";

import { AppText, COLORS, FONT_SIZE } from "./ui";

/**
 * A label and a row of large tap buttons, one of which is chosen (filled).
 * Used for Sort and Show on the home screen.
 */
export function ChoiceRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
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
            accessibilityState={{ checked: chosen }}
            style={({ pressed }) => [styles.chip, chosen && styles.chipChosen, pressed && styles.pressed]}
          >
            <Text style={[styles.chipText, chosen && styles.chipTextChosen]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  label: { minWidth: 48 },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.print,
  },
  chipChosen: { backgroundColor: COLORS.accent },
  chipText: { fontSize: FONT_SIZE.small, color: COLORS.accent, fontWeight: "600" },
  chipTextChosen: { color: COLORS.onAccent },
  pressed: { opacity: 0.7 },
});
