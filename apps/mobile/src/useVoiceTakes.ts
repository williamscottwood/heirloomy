import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from "expo-audio";
import { File, Paths } from "expo-file-system";
import { useCallback, useEffect, useRef, useState } from "react";

import type { RecordedClip } from "./lib/entries";
import { transcribeRecording } from "./lib/transcription";

export type VoiceStatus = "idle" | "recording" | "transcribing";

export const MAX_RECORDING_MS = 2 * 60 * 1000;

// Speech doesn't need stereo or music-quality bitrate: mono 64 kbps keeps a
// 2-minute clip around 1 MB (.m4a / AAC on both iOS and Android).
const VOICE_RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
};

/** Deletes a temporary file, ignoring errors (it may already be gone). */
function deleteQuietly(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Nothing to do: the OS clears the cache folder eventually anyway.
  }
}

/** Adds a new transcript to the end of the description. */
export function appendTranscript(previous: string, text: string): string {
  return previous.trim() ? `${previous.trim()} ${text}` : text;
}

/**
 * Recording voice takes for a description (New entry and Entry screens).
 * Each take is transcribed; its text is handed to `onText` for the user to
 * edit (never saved automatically), and the take is kept in `clips` to be
 * saved with the entry. Temporary playback copies are deleted when the
 * screen closes. `speaker` ("Who's telling it?") goes with each take as it
 * finishes.
 */
export function useVoiceTakes({
  onText,
  onMessage,
  onPermissionProblem,
}: {
  onText: (text: string) => void;
  onMessage: (message: string | null) => void;
  /** The microphone permission was refused. */
  onPermissionProblem: (canAskAgain: boolean) => void;
}) {
  const recorder = useAudioRecorder(VOICE_RECORDING);
  const recorderState = useAudioRecorderState(recorder);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [clips, setClips] = useState<RecordedClip[]>([]);
  const [speaker, setSpeaker] = useState("");
  const speakerRef = useRef(speaker);
  speakerRef.current = speaker;
  const finishing = useRef(false);

  // Latest callbacks, so finish() doesn't change identity on every render.
  const callbacks = useRef({ onText, onMessage });
  callbacks.current = { onText, onMessage };

  const clipsRef = useRef<RecordedClip[]>([]);
  clipsRef.current = clips;
  useEffect(() => () => clipsRef.current.forEach((clip) => deleteQuietly(clip.uri)), []);

  async function start() {
    onMessage(null);
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      onPermissionProblem(permission.canAskAgain);
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      finishing.current = false;
      recorder.record();
      setStatus("recording");
    } catch {
      onMessage("Couldn't start recording. Try again.");
    }
  }

  const finish = useCallback(async () => {
    if (finishing.current) {
      return;
    }
    finishing.current = true;
    setStatus("transcribing");
    try {
      const durationMs = recorder.getStatus().durationMillis;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri) {
        throw new Error("The recording couldn't be saved. Try again.");
      }
      // Read the audio now: the recorder may reuse the same file for the
      // next take, which would overwrite this one.
      const audio = await new File(uri).arrayBuffer();
      // A private copy of this take, so it can be played back before saving.
      const copy = new File(Paths.cache, `take-${Date.now()}.m4a`);
      copy.create();
      await copy.write(audio);
      const text = await transcribeRecording(audio);
      if (!text) {
        // A take with no words isn't worth keeping.
        callbacks.current.onMessage("No speech was heard. Try again a little closer to the microphone.");
        deleteQuietly(copy.uri);
      } else {
        callbacks.current.onText(text);
        const name = speakerRef.current.trim() || null;
        setClips((previous) => [...previous, { audio, durationMs, uri: copy.uri, speaker: name }]);
      }
    } catch (error) {
      callbacks.current.onMessage(error instanceof Error ? error.message : "Transcription failed. Try again.");
    } finally {
      setStatus("idle");
    }
  }, [recorder]);

  // Stop automatically at the 2-minute limit.
  useEffect(() => {
    if (status === "recording" && recorderState.durationMillis >= MAX_RECORDING_MS) {
      void finish();
    }
  }, [status, recorderState.durationMillis, finish]);

  return { status, durationMs: recorderState.durationMillis, clips, start, finish, speaker, setSpeaker };
}

export type VoiceTakes = ReturnType<typeof useVoiceTakes>;
