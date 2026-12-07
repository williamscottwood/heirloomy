import type { RecordingWithUrl } from "@app/shared";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppButton, AppText, COLORS } from "./ui";

function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

/**
 * A list of an entry's voice recordings, each with a large Play / Stop button.
 * One shared player: starting a recording stops whichever one was playing.
 */
export function RecordingsPlayer({
  recordings,
  onDelete,
  disabled,
}: {
  recordings: RecordingWithUrl[];
  /** When given, each recording gets a Delete button (the screen confirms first). */
  onDelete?: (recording: RecordingWithUrl) => void;
  disabled?: boolean;
}) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // When a recording plays to the end, its button goes back to "Play".
  useEffect(() => {
    if (status.didJustFinish) {
      setPlayingId(null);
    }
  }, [status.didJustFinish]);

  async function play(recording: RecordingWithUrl) {
    setError(null);
    if (!recording.audioUrl) {
      setError("This recording can't be played right now. Go back and open the entry again.");
      return;
    }
    try {
      // Play through the speaker even when the phone's silent switch is on.
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      player.replace({ uri: recording.audioUrl });
      player.play();
      setPlayingId(recording.id);
    } catch {
      setError("Couldn't play the recording. Try again.");
    }
  }

  function stop() {
    player.pause();
    void player.seekTo(0);
    setPlayingId(null);
  }

  if (recordings.length === 0) {
    return null;
  }

  return (
    <View style={styles.list}>
      <AppText>{recordings.length === 1 ? "Voice recording" : "Voice recordings"}</AppText>
      {recordings.map((recording, index) => {
        const isPlaying = playingId === recording.id;
        const label = recordings.length === 1 ? "" : ` ${index + 1}`;
        return (
          <View key={recording.id} style={styles.row}>
            <View style={styles.button}>
              <AppButton
                title={isPlaying ? `Stop${label}` : `Play${label}`}
                color={isPlaying ? COLORS.secondary : undefined}
                disabled={disabled}
                onPress={() => (isPlaying ? stop() : void play(recording))}
              />
            </View>
            <AppText muted>{formatDuration(recording.duration_ms)}</AppText>
            {onDelete && (
              <AppButton
                title="Delete"
                color={COLORS.danger}
                disabled={disabled}
                onPress={() => {
                  if (isPlaying) stop();
                  onDelete(recording);
                }}
              />
            )}
          </View>
        );
      })}
      {error && <AppText>{error}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  button: { flex: 1 },
});
