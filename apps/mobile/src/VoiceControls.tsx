import { ActivityIndicator, StyleSheet, View } from "react-native";

import { AppButton, AppText } from "./ui";
import { MAX_RECORDING_MS, type VoiceTakes } from "./useVoiceTakes";

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/**
 * Record / Stop / Transcribing... controls for `useVoiceTakes`, plus a line
 * saying how many new recordings will be saved.
 */
export function VoiceControls({
  voice,
  disabled,
  firstLabel,
}: {
  voice: VoiceTakes;
  disabled?: boolean;
  /** Button text before any take, e.g. "Record description". */
  firstLabel: string;
}) {
  const { status, durationMs, clips } = voice;
  return (
    <>
      {status === "recording" ? (
        <View style={styles.recordRow}>
          <AppText>
            Recording {formatDuration(durationMs)} / {formatDuration(MAX_RECORDING_MS)}
          </AppText>
          <AppButton title="Stop" onPress={() => void voice.finish()} />
        </View>
      ) : status === "transcribing" ? (
        <View style={styles.recordRow}>
          <ActivityIndicator />
          <AppText>Transcribing...</AppText>
        </View>
      ) : (
        <AppButton
          title={clips.length > 0 ? "Record more" : firstLabel}
          onPress={() => void voice.start()}
          disabled={disabled}
        />
      )}
      {clips.length > 0 && (
        <AppText muted>
          {clips.length === 1
            ? `1 new recording (${formatDuration(clips[0]?.durationMs ?? 0)}) will be saved when you press Save.`
            : `${clips.length} new recordings will be saved when you press Save.`}
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  recordRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
});
