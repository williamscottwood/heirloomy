import { Pressable, StyleSheet, Text, type TextProps } from "react-native";

// Large, readable sizes for an older audience. These are starting sizes:
// they still grow with the phone's own text-size setting.
export const FONT_SIZE = {
  body: 20,
  small: 17,
  input: 20,
  button: 20,
  title: 22,
} as const;

/** Text at a readable size. `muted` is for secondary info like dates. */
export function AppText({ style, muted, ...props }: TextProps & { muted?: boolean }) {
  return <Text style={[muted ? styles.muted : styles.body, style]} {...props} />;
}

/**
 * A large, full-width button. Same props as React Native's Button, which
 * can't change its text size.
 */
export function AppButton({
  title,
  onPress,
  disabled,
  color = "#1a5fb4",
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: color },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: FONT_SIZE.body, lineHeight: 28, color: "#111" },
  muted: { fontSize: FONT_SIZE.small, lineHeight: 24, color: "#555" },
  button: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 8, alignItems: "center" },
  buttonText: { color: "#fff", fontSize: FONT_SIZE.button, fontWeight: "600" },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
