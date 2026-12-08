"use client";

import { transcribeAudio, type NewTake } from "@app/shared";
import { useEffect, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";

export type RecorderStatus = "idle" | "recording" | "transcribing";

/** A take recorded in the browser; `url` plays it back before saving. */
export type BrowserTake = NewTake & { audio: Blob; url: string };

export const MAX_RECORDING_MS = 2 * 60 * 1000;

// AAC in an .m4a (MP4) file first: it's what the mobile app records, so it
// plays everywhere, including the iPhone app. Chrome, Edge and Safari can
// record it; Firefox falls back to Opus in WebM.
const PREFERRED_TYPES = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm"];

function pickMimeType(): string {
  return PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

/**
 * Records voice takes with the browser's built-in MediaRecorder (no extra
 * library). Each take is transcribed; its text goes to `onText` for the user
 * to edit (never saved automatically) and the take is kept in `takes` to be
 * saved when the user presses Save. Same 2-minute limit as the app.
 * `speaker` ("Who's telling it?") is attached to each take as it finishes.
 */
export function useBrowserRecorder({
  onText,
  onMessage,
}: {
  onText: (text: string) => void;
  onMessage: (message: string | null) => void;
}) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [takes, setTakes] = useState<BrowserTake[]>([]);
  const [speaker, setSpeaker] = useState("");
  // The name when a take finishes, read from the onstop handler.
  const speakerRef = useRef(speaker);
  useEffect(() => {
    speakerRef.current = speaker;
  }, [speaker]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const callbacks = useRef({ onText, onMessage });
  callbacks.current = { onText, onMessage };

  function releaseMicrophone() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  // Leaving the page: turn the microphone off and free the playback copies.
  const takesRef = useRef<BrowserTake[]>([]);
  takesRef.current = takes;
  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (recorder?.state === "recording") {
        recorder.onstop = null; // don't transcribe a take nobody will save
        recorder.stop();
      }
      releaseMicrophone();
      takesRef.current.forEach((take) => URL.revokeObjectURL(take.url));
    },
    [],
  );

  async function start() {
    onMessage(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      onMessage("This browser can't record audio. Try Chrome, Edge or Safari.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onMessage("Allow microphone access in your browser to record, then try again.");
      return;
    }
    streamRef.current = stream;

    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: 64000, // speech: a 2-minute take is about 1 MB
    });
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const durationMs = Date.now() - startedAt;
      releaseMicrophone();
      const contentType = recorder.mimeType || mimeType || "audio/webm";
      void transcribeTake(new Blob(chunks, { type: contentType }), contentType, durationMs);
    };
    recorderRef.current = recorder;
    recorder.start();
    setElapsedMs(0);
    setStatus("recording");
    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setElapsedMs(elapsed);
      if (elapsed >= MAX_RECORDING_MS) stop(); // the 2-minute limit
    }, 250);
  }

  function stop() {
    if (recorderRef.current?.state === "recording") {
      setStatus("transcribing");
      recorderRef.current.stop();
    }
  }

  async function transcribeTake(audio: Blob, contentType: string, durationMs: number) {
    setStatus("transcribing");
    try {
      const text = await transcribeAudio(createClient(), audio, contentType);
      if (!text) {
        // A take with no words isn't worth keeping.
        callbacks.current.onMessage("No speech was heard. Try again a little closer to the microphone.");
        return;
      }
      callbacks.current.onText(text);
      const name = speakerRef.current.trim() || null;
      setTakes((previous) => [
        ...previous,
        { audio, contentType, durationMs, speaker: name, url: URL.createObjectURL(audio) },
      ]);
    } catch (error) {
      callbacks.current.onMessage(error instanceof Error ? error.message : "Transcription failed. Try again.");
    } finally {
      setStatus("idle");
    }
  }

  return { status, elapsedMs, takes, start, stop, speaker, setSpeaker };
}

export type BrowserRecorder = ReturnType<typeof useBrowserRecorder>;
