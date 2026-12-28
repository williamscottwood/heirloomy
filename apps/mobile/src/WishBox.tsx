import { describeWish, wishAudience, type EntryInvite, type Wish } from "@app/shared";
import { StyleSheet, View } from "react-native";

import { AppText, COLORS, FONT_SIZE } from "./ui";

/**
 * The wish on an heirloom's screen, framed; nothing when there is none.
 * The owner also sees who else can see it; other people only ever get
 * wishes the owner shared with them.
 */
export function WishBox({ wish, ownerView = true, invite = null }: { wish: Wish | null; ownerView?: boolean; invite?: EntryInvite | null }) {
  if (!wish) {
    return null;
  }
  return (
    <View style={styles.box} accessibilityLabel={`${ownerView ? "Your" : "Their"} wish: ${describeWish(wish)}${wish.note ? `. ${wish.note}` : ""}`}>
      <AppText style={styles.eyebrow}>Wish</AppText>
      <AppText style={styles.headline}>
        {describeWish(wish)}
      </AppText>
      {!!wish.note && (
        <AppText muted style={styles.note}>
          {wish.note}
        </AppText>
      )}
      {ownerView && (
        <AppText muted style={styles.who}>
          {wishAudience(wish, invite)}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 2,
    padding: 12,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: COLORS.coralLine,
    borderRadius: 12,
  },
  eyebrow: { fontSize: FONT_SIZE.small, fontWeight: "700", color: COLORS.coral },
  headline: { fontSize: 22, lineHeight: 30 },
  note: { fontStyle: "italic" },
  who: { fontSize: FONT_SIZE.small, marginTop: 4 },
});
