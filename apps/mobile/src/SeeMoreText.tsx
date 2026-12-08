import { useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle } from "react-native";

import { AppText, COLORS, FONT_SIZE } from "./ui";

const LINES = 3;

/**
 * A description cut to three lines, with "See more" to show all of it and
 * "See less" to fold it again. The link only shows when the text really is
 * longer than three lines: an invisible full copy is measured to find out.
 */
export function SeeMoreText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  return (
    <View>
      {/* Invisible, full-length copy at the same width, only for measuring. */}
      <AppText
        serif
        style={[style, styles.measure]}
        onTextLayout={(event) => setOverflows(event.nativeEvent.lines.length > LINES)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {text}
      </AppText>
      <AppText serif style={style} numberOfLines={expanded ? undefined : LINES}>
        {text}
      </AppText>
      {overflows && (
        <Pressable
          onPress={() => setExpanded((value) => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          hitSlop={10}
        >
          <AppText style={styles.link}>{expanded ? "See less" : "See more"}</AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  measure: { position: "absolute", left: 0, right: 0, opacity: 0 },
  link: {
    fontSize: FONT_SIZE.small,
    color: COLORS.accent,
    textDecorationLine: "underline",
    paddingVertical: 4,
  },
});
