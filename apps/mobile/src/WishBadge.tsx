import { describeWish, type Wish } from "@app/shared";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { AppButton, AppText, COLORS } from "./ui";

/**
 * A small gift box on an heirloom's photo in the grids, shown only when it
 * has a wish the viewer may see. Tapping it opens the wish in a pop-up.
 * Same look as the website's WishBadge.
 */
export function WishBadge({
  wish,
  title,
  style,
}: {
  wish: Wish | null;
  title: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const [open, setOpen] = useState(false);
  if (!wish) {
    return null;
  }
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={title ? `See the wish for ${title}` : "See the wish for this heirloom"}
        hitSlop={8}
        style={({ pressed }) => [styles.badge, pressed && styles.pressed, style]}
      >
        <GiftIcon />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          {/* Tapping outside the box closes it; the Close button is the one read aloud. */}
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
          <View style={styles.dialog} accessibilityViewIsModal>
            <ScrollView contentContainerStyle={styles.dialogContent}>
              <AppText style={styles.dialogTitle} accessibilityRole="header">
                {title ? `The wish for ${title}` : "The wish for this heirloom"}
              </AppText>
              <View style={styles.wish}>
                <AppText style={styles.headline}>{describeWish(wish)}</AppText>
                {!!wish.note && (
                  <AppText muted style={styles.note}>
                    {wish.note}
                  </AppText>
                )}
              </View>
              <AppButton title="Close" onPress={close} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

/** A gift box drawn with plain Views (no icon library): bow, lid, box, ribbon. */
function GiftIcon() {
  return (
    <View style={styles.gift}>
      <View style={styles.bow}>
        <View style={[styles.loop, styles.loopLeft]} />
        <View style={[styles.loop, styles.loopRight]} />
      </View>
      <View style={styles.lid} />
      <View style={styles.box}>
        <View style={styles.ribbon} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: COLORS.coral,
  },
  pressed: { opacity: 0.7 },
  gift: { alignItems: "center" },
  bow: { flexDirection: "row", marginBottom: -1 },
  loop: { width: 8, height: 7, borderWidth: 2, borderColor: COLORS.coral, borderRadius: 4 },
  loopLeft: { transform: [{ rotate: "20deg" }] },
  loopRight: { transform: [{ rotate: "-20deg" }] },
  lid: { width: 22, height: 5, borderRadius: 1, backgroundColor: COLORS.coral },
  box: {
    width: 18,
    height: 11,
    alignItems: "center",
    borderWidth: 2,
    borderTopWidth: 0,
    borderColor: COLORS.coral,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  ribbon: { width: 2, height: "100%", backgroundColor: COLORS.coral },
  backdrop: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "rgba(23, 38, 60, 0.55)" },
  dialog: { maxHeight: "90%", backgroundColor: COLORS.surface, borderRadius: 16 },
  dialogContent: { gap: 14, padding: 20 },
  dialogTitle: { fontSize: 24, lineHeight: 32, fontWeight: "700" },
  wish: {
    gap: 4,
    padding: 12,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: COLORS.coralLine,
    borderRadius: 12,
  },
  headline: { fontSize: 22, lineHeight: 30 },
  note: { fontStyle: "italic" },
});
