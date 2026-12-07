import { Platform, Pressable, StyleSheet, Text, type TextProps } from "react-native";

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
 * A subtle take on the website's "family album" theme: cream paper, sepia
 * ink, burgundy accents. Same values as apps/web/src/app/globals.css.
 * Contrast stays high (ink on paper about 12:1, muted about 6:1).
 */
export const COLORS = {
  paper: "#f6efdf",
  print: "#fffdf7",
  ink: "#33251a",
  muted: "#64503f",
  line: "#d8c7a5",
  photoBackground: "#ece2cc",
  accent: "#7a2e2e",
  secondary: "#64503f",
  danger: "#8b1c1c",
  onAccent: "#fffdf7",
} as const;

/** The phone's built-in serif (Georgia on iPhone), used for titles: no font download. */
export const SERIF = Platform.select({ ios: "Georgia", default: "serif" });

/** Header and background styling shared by every screen. */
export const SCREEN_OPTIONS = {
  headerStyle: { backgroundColor: COLORS.paper },
  headerShadowVisible: false,
  headerTintColor: COLORS.accent,
  headerTitleStyle: { fontSize: FONT_SIZE.title, fontFamily: SERIF, color: COLORS.ink },
  contentStyle: { backgroundColor: COLORS.paper },
} as const;

/** Shared look for text boxes: white "print" paper with a warm border. */
export const inputStyle = {
  borderWidth: 1,
  borderColor: COLORS.line,
  borderRadius: 6,
  padding: 12,
  fontSize: FONT_SIZE.input,
  color: COLORS.ink,
  backgroundColor: COLORS.print,
} as const;

/** Text at a readable size. `muted` is for secondary info like dates; `serif` for captions. */
export function AppText({
  style,
  muted,
  serif,
  ...props
}: TextProps & { muted?: boolean; serif?: boolean }) {
  return (
    <Text
      style={[muted ? styles.muted : styles.body, serif && { fontFamily: SERIF }, style]}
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
  button: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 8, alignItems: "center" },
  buttonText: { color: COLORS.onAccent, fontSize: FONT_SIZE.button, fontWeight: "600" },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
