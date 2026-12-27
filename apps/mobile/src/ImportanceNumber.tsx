import { importanceFontSize, importanceTier, type ImportanceTier } from "@app/shared";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { COLORS } from "./ui";

// Quiet ratings stay readable but low-key; treasures stand out in sunny yellow.
const TIER_STYLES: Record<ImportanceTier, { circle: ViewStyle; color: string; weight: "600" | "700" }> = {
  quiet: {
    circle: { backgroundColor: "rgba(255,255,255,0.95)", borderColor: COLORS.line, borderWidth: 1 },
    color: COLORS.muted,
    weight: "600",
  },
  middle: {
    circle: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.surface, borderWidth: 2 },
    color: COLORS.accentDark,
    weight: "700",
  },
  treasure: {
    circle: { backgroundColor: COLORS.sun, borderColor: COLORS.surface, borderWidth: 2 },
    color: COLORS.ink,
    weight: "700",
  },
};

/**
 * An entry's importance as a round badge with just the number, growing and
 * getting bolder from 1 (not important) to 10 (a family treasure). Draws
 * nothing for unrated entries. Same look as the website's ImportanceNumber.
 */
export function ImportanceNumber({
  importance,
  smallest = 14,
  largest = 26,
  style,
}: {
  importance: number | null;
  smallest?: number;
  largest?: number;
  style?: StyleProp<ViewStyle>;
}) {
  if (importance === null) {
    return null;
  }
  const fontSize = importanceFontSize(importance, smallest, largest);
  const tier = TIER_STYLES[importanceTier(importance)];
  const size = Math.round(fontSize * 1.8);
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Importance ${importance} of 10`}
      style={[styles.circle, tier.circle, { minWidth: size, height: size, borderRadius: size / 2 }, style]}
    >
      {/* Fixed size: the badge must fit on a photo even with large phone text. */}
      <Text allowFontScaling={false} style={{ fontSize, color: tier.color, fontWeight: tier.weight }}>
        {importance}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
});
