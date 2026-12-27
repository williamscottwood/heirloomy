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

/**
 * The website's bright, modern colours: near-white page, white cards, navy
 * text, teal accents, coral and yellow highlights. Same values as
 * apps/web/src/app/globals.css. Contrast stays high (ink on page about 14:1,
 * muted 6.7:1); yellow is only ever a background, with ink on top.
 */
export const COLORS = {
  page: "#f6fafb",
  surface: "#ffffff",
  ink: "#17263c",
  muted: "#4a5a70",
  line: "#d6e1e7",
  field: "#75879a",
  photoBackground: "#e6eef2",
  accent: "#0b6b68",
  accentDark: "#084f4d",
  accentSoft: "#ddf1ef",
  coral: "#c2412d",
  coralSoft: "#fdeae5",
  coralLine: "#f3c3b8",
  sun: "#ffc94d",
  sunSoft: "#fff5da",
  secondary: "#4a5a70",
  danger: "#b3261e",
  onAccent: "#ffffff",
} as const;

/** Header and background styling shared by every screen. */
export const SCREEN_OPTIONS = {
  headerStyle: { backgroundColor: COLORS.page },
  headerShadowVisible: false,
  headerTintColor: COLORS.accent,
  headerTitleStyle: { fontSize: FONT_SIZE.title, fontWeight: "700", color: COLORS.ink },
  contentStyle: { backgroundColor: COLORS.page },
} as const;

/** Shared look for text boxes: white with a clear border. */
export const inputStyle = {
  borderWidth: 1,
  borderColor: COLORS.field,
  borderRadius: 12,
  padding: 12,
  fontSize: FONT_SIZE.input,
  color: COLORS.ink,
  backgroundColor: COLORS.surface,
} as const;

/** Text at a readable size. `muted` is for secondary info like dates. */
export function AppText({
  style,
  muted,
  ...props
}: TextProps & { muted?: boolean }) {
  return (
    <Text
      style={[muted ? styles.muted : styles.body, style]}
      {...props}
    />
  );
}

/**
 * A large, full-width button. Same props as React Native's Button, which
 * can't change its text size.
 */
export function AppButton({
  title,
  onPress,
  disabled,
  color = COLORS.accent,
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
  body: { fontSize: FONT_SIZE.body, lineHeight: 28, color: COLORS.ink },
  muted: { fontSize: FONT_SIZE.small, lineHeight: 24, color: COLORS.muted },
  button: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, alignItems: "center" },
  buttonText: { color: COLORS.onAccent, fontSize: FONT_SIZE.button, fontWeight: "700" },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
