import { MAX_SPEAKER_LENGTH, RECORDING_PROMPTS } from "@app/shared";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";

import { knownSpeakers } from "./lib/entries";
import { AppButton, AppText, COLORS, FONT_SIZE, SERIF, inputStyle } from "./ui";
import { MAX_RECORDING_MS, type VoiceTakes } from "./useVoiceTakes";

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/**
 * Record / Stop / Transcribing... controls for `useVoiceTakes`, plus a line
 * saying how many new recordings will be saved, and two small links:
 * "Who's telling it?" (a name for the next recordings, with names used
 * before as quick choices) and "Need ideas?" (gentle questions).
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
      <SpeakerAndIdeas voice={voice} disabled={disabled} />
    </>
  );
}

function SpeakerAndIdeas({ voice, disabled }: { voice: VoiceTakes; disabled?: boolean }) {
  const [speakerOpen, setSpeakerOpen] = useState(false);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [names, setNames] = useState<string[]>([]);

  // Names used before, loaded when the box is first opened.
  useEffect(() => {
    if (!speakerOpen) return;
    let cancelled = false;
    knownSpeakers()
      .then((loaded) => {
        if (!cancelled) setNames(loaded);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [speakerOpen]);

  const name = voice.speaker.trim();
  return (
    <View style={styles.extras}>
      <View style={styles.linkRow}>
        <Pressable onPress={() => setSpeakerOpen((open) => !open)} accessibilityRole="button" hitSlop={8}>
          <AppText style={styles.link}>{name ? `Told by ${name}` : "Who\u2019s telling it?"}</AppText>
        </Pressable>
        <Pressable onPress={() => setIdeasOpen((open) => !open)} accessibilityRole="button" hitSlop={8}>
          <AppText style={styles.link}>{ideasOpen ? "Hide ideas" : "Need ideas?"}</AppText>
        </Pressable>
      </View>

      {speakerOpen && (
        <View style={styles.box}>
          <AppText muted>Who’s telling it? Their name goes with each new recording.</AppText>
          <TextInput
            style={styles.input}
            value={voice.speaker}
            onChangeText={voice.setSpeaker}
            placeholder="e.g. Aunt Mary, or Me"
            placeholderTextColor={COLORS.muted}
            maxLength={MAX_SPEAKER_LENGTH}
            editable={!disabled}
            returnKeyType="done"
            accessibilityLabel="Who's telling it"
          />
          {names.length > 0 && (
            <View style={styles.chips}>
              {names.map((known) => {
                const chosen = known === name;
                return (
                  <Pressable
                    key={known}
                    onPress={() => voice.setSpeaker(known)}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityState={{ selected: chosen }}
                    style={[styles.chip, chosen && styles.chipChosen]}
                  >
                    <AppText style={[styles.chipText, chosen && styles.chipTextChosen]}>{known}</AppText>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      )}

      {ideasOpen && (
        <View style={styles.box}>
          {RECORDING_PROMPTS.map((prompt) => (
            <AppText key={prompt} serif>
              {"\u2022 "}
              {prompt}
            </AppText>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  recordRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  extras: { gap: 8 },
  linkRow: { flexDirection: "row", flexWrap: "wrap", columnGap: 20, rowGap: 4 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  box: { gap: 6, borderLeftWidth: 4, borderLeftColor: COLORS.line, paddingLeft: 12 },
  input: { ...inputStyle, paddingVertical: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.print,
  },
  chipChosen: { backgroundColor: COLORS.accent },
  chipText: { fontSize: FONT_SIZE.small, color: COLORS.accent, fontWeight: "600", fontFamily: SERIF },
  chipTextChosen: { color: COLORS.onAccent },
});
