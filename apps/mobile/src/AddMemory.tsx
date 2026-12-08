import { MAX_MEMORY_TRANSCRIPT_LENGTH } from "@app/shared";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { saveFamilyMemories } from "./lib/entries";
import { useVoiceTakes } from "./useVoiceTakes";
import { AppButton, AppText, COLORS, FONT_SIZE, inputStyle } from "./ui";
import { VoiceControls } from "./VoiceControls";

/**
 * "+ Add your memory" for a relative viewing a shared heirloom: record one
 * or more takes, check each one's words (never saved unseen), then Save.
 * Remounted after saving so it starts fresh.
 */
export function AddMemory(props: {
  entryId: string;
  ownerId: string;
  firstPosition: number;
  defaultSpeaker: string | null;
  /** Called after saving, to reload the entry. */
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" hitSlop={10}>
        <AppText style={styles.link}>+ Add your memory</AppText>
      </Pressable>
    );
  }
  return (
    <MemoryRecorder
      key={round}
      {...props}
      onSaved={() => {
        setRound((n) => n + 1);
        props.onSaved();
      }}
      onCancel={() => setOpen(false)}
    />
  );
}

function MemoryRecorder({
  entryId,
  ownerId,
  firstPosition,
  defaultSpeaker,
  onSaved,
  onCancel,
}: {
  entryId: string;
  ownerId: string;
  firstPosition: number;
  defaultSpeaker: string | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  // One text per take, in the same order (onText runs just before a take is kept).
  const [texts, setTexts] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const voice = useVoiceTakes({
    onText: (text) => setTexts((current) => [...current, text]),
    onMessage: setMessage,
    onPermissionProblem: (canAskAgain) =>
      setMessage(
        canAskAgain
          ? "Allow access to your microphone to continue."
          : "Access to your microphone is turned off. Turn it on in Settings.",
      ),
  });
  const { setSpeaker } = voice;

  useEffect(() => {
    if (defaultSpeaker) setSpeaker(defaultSpeaker);
  }, [defaultSpeaker, setSpeaker]);

  const busy = saving || voice.status !== "idle";

  async function save() {
    setMessage(null);
    setSaving(true);
    try {
      await saveFamilyMemories({ ownerId, entryId, firstPosition, clips: voice.clips, texts });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Saving your memory failed. Try again.");
      setSaving(false);
      return;
    }
    onSaved();
  }

  return (
    <View style={styles.box}>
      <AppText serif style={styles.heading} accessibilityRole="header">
        Your memory of it
      </AppText>
      <AppText muted>
        Tell what you remember about it, in your own voice. Your words are written out so you can check them before
        saving.
      </AppText>
      <VoiceControls voice={voice} disabled={busy} firstLabel="Record your memory" />

      {voice.clips.map((clip, index) => (
        <View key={clip.uri} style={styles.take}>
          <AppText muted>
            Recording {index + 1}: your words (fix anything that was misheard)
          </AppText>
          <TextInput
            value={texts[index] ?? ""}
            onChangeText={(value) => setTexts((current) => current.map((text, i) => (i === index ? value : text)))}
            maxLength={MAX_MEMORY_TRANSCRIPT_LENGTH}
            multiline
            editable={!saving}
            style={[inputStyle, styles.words]}
            accessibilityLabel={`Your words for recording ${index + 1}`}
          />
        </View>
      ))}

      {message && <AppText>{message}</AppText>}
      <AppButton
        title={saving ? "Saving…" : "Save"}
        onPress={() => void save()}
        disabled={busy || voice.clips.length === 0}
      />
      <Pressable onPress={onCancel} disabled={saving} accessibilityRole="button" hitSlop={10}>
        <AppText style={styles.link}>Cancel</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10, borderLeftWidth: 4, borderLeftColor: COLORS.accent, paddingLeft: 12 },
  heading: { fontSize: FONT_SIZE.title, fontWeight: "600" },
  take: { gap: 6 },
  words: { minHeight: 90, textAlignVertical: "top" },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
});
