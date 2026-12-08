import { MAX_IMPORTANCE, MIN_IMPORTANCE } from "@app/shared";
// The standard React Native slider (React Native has none built in); it's
// included in Expo Go.
import Slider from "@react-native-community/slider";
import { useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ImportanceNumber } from "./ImportanceNumber";
import { AppText, COLORS, FONT_SIZE } from "./ui";

/**
 * "How important is this to your family?" as a 1-10 slider, with the chosen
 * number shown large beside the question. Empty (null) until the slider is
 * touched; "Clear rating" empties it again. Directly under the photo on the
 * New entry and Entry screens; saved with Save.
 */
export function ImportanceSlider({
  value,
  onChange,
  disabled,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
}) {
  // Only a real touch changes the rating: some platforms report a change
  // when the slider first appears, which must not rate an unrated entry.
  const touching = useRef(false);

  return (
    <View style={styles.box}>
      <View style={styles.headingRow}>
        <AppText serif style={styles.heading}>
          How important is this to your family?
        </AppText>
        {value === null ? (
          <AppText muted>Not rated</AppText>
        ) : (
          <ImportanceNumber importance={value} smallest={16} largest={26} />
        )}
      </View>
      <Slider
        style={styles.slider}
        minimumValue={MIN_IMPORTANCE}
        maximumValue={MAX_IMPORTANCE}
        step={1}
        value={value ?? 5}
        // Touching an unrated slider rates it, even without moving it.
        onSlidingStart={(start) => {
          touching.current = true;
          if (value === null) onChange(Math.round(start));
        }}
        onValueChange={(next) => {
          if (touching.current) onChange(Math.round(next));
        }}
        // Also fires for a tap on the track (tapToSeek).
        onSlidingComplete={(end) => {
          touching.current = false;
          onChange(Math.round(end));
        }}
        tapToSeek
        disabled={disabled}
        minimumTrackTintColor={value === null ? COLORS.line : COLORS.accent}
        maximumTrackTintColor={COLORS.line}
        thumbTintColor={value === null ? COLORS.muted : COLORS.accent}
        accessibilityLabel="How important is this to your family?"
        accessibilityUnits="out of 10"
      />
      <View style={styles.endsRow}>
        <AppText muted>1 · Not important</AppText>
        <AppText muted>10 · Treasure</AppText>
      </View>
      {value !== null && !disabled && (
        <Pressable onPress={() => onChange(null)} accessibilityRole="button" hitSlop={10} style={styles.clear}>
          <AppText style={styles.clearText}>Clear rating</AppText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 2 },
  headingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  heading: { flex: 1, fontWeight: "600" },
  // Tall touch area so the thumb is easy to grab.
  slider: { width: "100%", height: 48 },
  endsRow: { flexDirection: "row", justifyContent: "space-between" },
  clear: { alignSelf: "flex-start" },
  clearText: { fontSize: FONT_SIZE.small, color: COLORS.accent, textDecorationLine: "underline" },
});
