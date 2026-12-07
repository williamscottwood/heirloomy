import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

const SIZE = 56;
const COLOR = "#1a5fb4";

/**
 * A large round button that plays a list of recordings back to back, in
 * order. While playing it shows a stop square; tap again to stop.
 * The play/stop shapes are drawn with plain Views (no icon library).
 * `sources` are playable URIs: signed https URLs or local file:// paths.
 */
export function PlayAllButton({ sources, disabled }: { sources: string[]; disabled?: boolean }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  // Index of the recording playing now, or null when stopped.
  const [current, setCurrent] = useState<number | null>(null);

  function playAt(index: number) {
    const source = sources[index];
    if (source === undefined) {
      setCurrent(null);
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
      player.pause();
      setCurrent(null);
      return;
    }
    // Play through the speaker even when the phone's silent switch is on.
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    playAt(0);
  }

  if (sources.length === 0) {
    return null;
  }

  const playing = current !== null;
  return (
    <Pressable
      onPress={() => void toggle()}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={playing ? "Stop voice recording" : "Play voice recording"}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {playing ? <View style={styles.stop} /> : <View style={styles.play} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: COLOR,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  // A right-pointing triangle made from borders, nudged right so it looks
  // centred in the circle.
  play: {
    width: 0,
    height: 0,
    marginLeft: 5,
    borderTopWidth: 12,
    borderBottomWidth: 12,
    borderLeftWidth: 20,
    borderTopColor: "transparent",
    borderBottomColor: "transparent",
    borderLeftColor: "#fff",
  },
  stop: { width: 18, height: 18, borderRadius: 2, backgroundColor: "#fff" },
});
