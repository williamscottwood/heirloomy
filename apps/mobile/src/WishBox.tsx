import { describeWish, type Wish } from "@app/shared";
import { StyleSheet, View } from "react-native";

import { AppText, COLORS, FONT_SIZE } from "./ui";

/**
 * The wish on an heirloom's screen, framed; nothing when there is none.
 * The owner also sees whether family can see it; family members only ever
 * get wishes the owner shared.
 */
export function WishBox({ wish, ownerView = true }: { wish: Wish | null; ownerView?: boolean }) {
  if (!wish) {
    return null;
  }
  return (
    <View style={styles.box} accessibilityLabel={`${ownerView ? "Your" : "Their"} wish: ${describeWish(wish)}${wish.note ? `. ${wish.note}` : ""}`}>
      <AppText style={styles.eyebrow}>WISH</AppText>
      <AppText serif style={styles.headline}>
        {describeWish(wish)}
      </AppText>
      {!!wish.note && (
        <AppText serif muted style={styles.note}>
          {wish.note}
        </AppText>
      )}
      {ownerView && (
        <AppText muted style={styles.who}>
          {wish.family_can_see ? "Family you share with can see this wish." : "Only you can see this wish."}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 2,
    padding: 12,
    backgroundColor: COLORS.print,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.accent,
    borderRadius: 3,
  },
  eyebrow: { fontSize: 14, fontWeight: "700", letterSpacing: 2, color: COLORS.accent },
  headline: { fontSize: 22, lineHeight: 30 },
  note: { fontStyle: "italic" },
  who: { fontSize: FONT_SIZE.small, marginTop: 4 },
});
