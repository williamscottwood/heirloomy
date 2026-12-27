"use client";

import { useEffect, useRef, useState } from "react";

// Only one button plays at a time: starting one stops whichever was playing.
let stopCurrent: (() => void) | null = null;

/**
 * A round speaker button that plays an entry's recordings back to back, in
 * order, using the browser's built-in audio. Shows a stop square while
 * playing. The icons are inline SVG (no icon library).
 * `small` is the compact version shown on photos in the album grid.
 */
export function PlayAllButton({
  sources,
  disabled,
  small,
  className = "",
}: {
  sources: string[];
  disabled?: boolean;
  small?: boolean;
  className?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stopRef = useRef(() => {
    audioRef.current?.pause();
    setCurrent(null);
  });

  // Stop playback if the page is left mid-recording.
  useEffect(() => {
    const stop = stopRef.current;
    return () => {
      stop();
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
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.onended = () => playAt(index + 1);
    audio.src = source;
    setCurrent(index);
    audio.play().catch(() => {
      setCurrent(null);
      setError("Couldn't play the recording. Refresh the page and try again.");
    });
  }

  function toggle() {
    setError(null);
    if (current !== null) {
      stopRef.current();
      if (stopCurrent === stopRef.current) stopCurrent = null;
      return;
    }
    if (stopCurrent && stopCurrent !== stopRef.current) {
      stopCurrent();
    }
    stopCurrent = stopRef.current;
    playAt(0);
  }

  if (sources.length === 0) {
    return null;
  }

  const playing = current !== null;
  const button = (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled}
      aria-label={playing ? "Stop voice recording" : "Play voice recording"}
      title={playing ? "Stop" : "Play voice recording"}
      className={`btn rounded-full p-0 ${small ? "w-12 h-12 ring-2 ring-surface shadow-md" : "w-16 h-16"}`}
    >
      {playing ? <StopIcon small={small} /> : <SpeakerIcon small={small} />}
    </button>
  );

  if (small) {
    return (
      <div className={className}>
        {button}
        {error && <span className="sr-only" role="alert">{error}</span>}
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center gap-1 shrink-0 ${className}`}>
      {button}
      <span className="text-sm text-muted">{playing ? "Stop" : "Listen"}</span>
      {error && (
        <p role="alert" className="text-sm max-w-32 text-center">
          {error}
        </p>
      )}
    </div>
  );
}

function SpeakerIcon({ small }: { small?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={small ? "w-6 h-6" : "w-8 h-8"}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9 H8 L13 5 V19 L8 15 H4 Z" fill="currentColor" />
      <path d="M16 9.5 C 17.3 10.8, 17.3 13.2, 16 14.5" />
      <path d="M18.5 7 C 21 9.5, 21 14.5, 18.5 17" />
    </svg>
  );
}

function StopIcon({ small }: { small?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={small ? "w-5 h-5" : "w-7 h-7"} aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />
    </svg>
  );
}
