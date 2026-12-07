import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { COLORS } from "./ui";

const COLOR = COLORS.accent;

// Only one button plays at a time: starting one stops whichever was playing.
let stopCurrent: (() => void) | null = null;

/**
 * A round button that plays a list of recordings back to back, in order.
 * While playing it shows a stop square; tap again to stop. The play/stop
 * shapes are drawn with plain Views (no icon library).
 * `sources` are playable URIs: signed https URLs or local file:// paths.
 * `size` is the diameter: 56 beside a text box, smaller on photo tiles.
 */
export function PlayAllButton({
  sources,
  disabled,
  size = 56,
  style,
}: {
  sources: string[];
  disabled?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  // Index of the recording playing now, or null when stopped.
  const [current, setCurrent] = useState<number | null>(null);

  const stopRef = useRef(() => {
    player.pause();
    setCurrent(null);
  });

  // If this button goes away while playing, release the "now playing" slot.
  useEffect(() => {
    const stop = stopRef.current;
    return () => {
      if (stopCurrent === stop) stopCurrent = null;
    };
  }, []);

  function playAt(index: number) {
    const source = sources[index];
    if (source === undefined) {
      setCurrent(null);
      if (stopCurrent === stopRef.current) stopCurrent = null;
      return;
    }
    player.replace({ uri: source });
    player.play();
    setCurrent(index);
  }

  // When one recording ends, move on to the next (or stop after the last).
  useEffect(() => {
    if (status.didJustFinish && current !== null) {
      playAt(current + 1);
    }
    // playAt is recreated each render; reacting to the finish event is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.didJustFinish]);

  async function toggle() {
    if (current !== null) {
      stopRef.current();
      if (stopCurrent === stopRef.current) stopCurrent = null;
      return;
    }
    if (stopCurrent && stopCurrent !== stopRef.current) {
      stopCurrent();
    }
    stopCurrent = stopRef.current;
    // Play through the speaker even when the phone's silent switch is on.
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    playAt(0);
  }

  if (sources.length === 0) {
    return null;
  }

  const playing = current !== null;
  const scale = size / 56;
  return (
    <Pressable
      onPress={() => void toggle()}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={playing ? "Stop voice recording" : "Play voice recording"}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {playing ? (
        <View style={[styles.stop, { width: 18 * scale, height: 18 * scale }]} />
      ) : (
        <View
          style={[
            styles.play,
            {
              marginLeft: 5 * scale,
              borderTopWidth: 12 * scale,
              borderBottomWidth: 12 * scale,
              borderLeftWidth: 20 * scale,
            },
          ]}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: COLOR,
    alignItems: "center",
    justifyContent: "center",
    // A white ring so the button stands out on top of a photo.
    borderWidth: 2,
    borderColor: COLORS.onAccent,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  // A right-pointing triangle made from borders, nudged right so it looks
  // centred in the circle.
  play: {
    width: 0,
    height: 0,
    borderTopColor: "transparent",
    borderBottomColor: "transparent",
    borderLeftColor: COLORS.onAccent,
  },
  stop: { borderRadius: 2, backgroundColor: COLORS.onAccent },
});
