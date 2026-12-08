import { MAX_SPEAKER_LENGTH, type RecordingWithUrl } from "@app/shared";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppButton, AppText, COLORS, FONT_SIZE, inputStyle } from "./ui";

function formatDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

/**
 * A list of an entry's voice recordings, each with a large Play / Stop button.
 * One shared player: starting a recording stops whichever one was playing.
 * Each shows who told it, if known.
 */
export function RecordingsPlayer({
  recordings,
  onDelete,
  onRename,
  disabled,
  heading,
  canDelete = () => true,
}: {
  recordings: RecordingWithUrl[];
  /** Text above the list; "Voice recording(s)" by default. */
  heading?: string;
  /** With onDelete: which recordings get a Delete button (all by default). */
  canDelete?: (recording: RecordingWithUrl) => boolean;
  /** When given, each recording gets a Delete button (the screen confirms first). */
  onDelete?: (recording: RecordingWithUrl) => void;
  /** When given, who told each recording can be changed (saved straight away). */
  onRename?: (recording: RecordingWithUrl, name: string) => Promise<void>;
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
      <AppText serif={!!heading} style={heading ? styles.heading : undefined} accessibilityRole={heading ? "header" : undefined}>
        {heading ?? (recordings.length === 1 ? "Voice recording" : "Voice recordings")}
      </AppText>
      {recordings.map((recording, index) => {
        const isPlaying = playingId === recording.id;
        const label = recordings.length === 1 ? "" : ` ${index + 1}`;
        return (
          <View key={recording.id} style={styles.item}>
          {onRename ? (
            <SpeakerName recording={recording} onRename={onRename} disabled={disabled} />
          ) : (
            !!recording.speaker && <AppText serif>Told by {recording.speaker}</AppText>
          )}
          {/* A family memory's words (the owner's are in the description). */}
          {!!recording.transcript && (
            <AppText serif muted style={styles.transcript}>
              {recording.transcript}
            </AppText>
          )}
          {!!recording.transcript && (
            <AppText muted>Added {new Date(recording.created_at).toLocaleDateString()}</AppText>
          )}
          <View style={styles.row}>
            <View style={styles.button}>
              <AppButton
                title={isPlaying ? `Stop${label}` : `Play${label}`}
                color={isPlaying ? COLORS.secondary : undefined}
                disabled={disabled}
                onPress={() => (isPlaying ? stop() : void play(recording))}
              />
            </View>
            <AppText muted>{formatDuration(recording.duration_ms)}</AppText>
            {onDelete && canDelete(recording) && (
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
          </View>
        );
      })}
      {error && <AppText>{error}</AppText>}
    </View>
  );
}

/** Who told one saved recording, with a link to change it (Edit screen). */
function SpeakerName({
  recording,
  onRename,
  disabled,
}: {
  recording: RecordingWithUrl;
  onRename: (recording: RecordingWithUrl, name: string) => Promise<void>;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(recording.speaker ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      await onRename(recording, name);
      setEditing(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Saving the name failed. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <View style={styles.speakerRow}>
        {!!recording.speaker && <AppText serif>Told by {recording.speaker}</AppText>}
        <Pressable
          onPress={() => {
            setName(recording.speaker ?? "");
            setEditing(true);
          }}
          disabled={disabled}
          accessibilityRole="button"
          hitSlop={8}
        >
          <AppText style={styles.link}>{recording.speaker ? "Change name" : "Add who’s telling it"}</AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.editBox}>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Aunt Mary"
        placeholderTextColor={COLORS.muted}
        maxLength={MAX_SPEAKER_LENGTH}
        editable={!saving}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        accessibilityLabel="Who's telling this recording"
      />
      <View style={styles.speakerRow}>
        <AppButton title={saving ? "Saving..." : "Save name"} onPress={() => void save()} disabled={saving} />
        <Pressable onPress={() => setEditing(false)} disabled={saving} accessibilityRole="button" hitSlop={8}>
          <AppText style={styles.link}>Cancel</AppText>
        </Pressable>
      </View>
      {message && <AppText>{message}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: FONT_SIZE.title, fontWeight: "600" },
  transcript: { fontStyle: "italic" },
  list: { gap: 8 },
  item: { gap: 4 },
  speakerRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14, rowGap: 4 },
  link: { color: COLORS.accent, textDecorationLine: "underline", paddingVertical: 4 },
  editBox: { gap: 6 },
  input: { ...inputStyle, paddingVertical: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  button: { flex: 1 },
});
