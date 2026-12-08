"use client";

import { MAX_SPEAKER_LENGTH, RECORDING_PROMPTS, listSpeakers } from "@app/shared";
import { useEffect, useState } from "react";

import { createClient } from "@/lib/supabase/client";

import { MAX_RECORDING_MS, type BrowserRecorder } from "./use-browser-recorder";

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function MicrophoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Record / Stop / Transcribing... for `useBrowserRecorder`, plus a line
 * saying how many new recordings will be saved, and two small links:
 * "Who's telling it?" (a name for the next recordings, with names used
 * before as quick choices) and "Need ideas?" (gentle questions). Used on the
 * New entry and edit pages.
 */
export function VoiceControls({
  recorder,
  disabled,
  firstLabel,
}: {
  recorder: BrowserRecorder;
  disabled?: boolean;
  /** Button text before any new take, e.g. "Record description". */
  firstLabel: string;
}) {
  const takeCount = recorder.takes.length;
  return (
    <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-3" aria-live="polite">
      {recorder.status === "recording" ? (
        <>
          <span className="flex items-center gap-2">
            <span className="inline-block w-3 h-3 rounded-full bg-accent animate-pulse" aria-hidden="true" />
            Recording {formatDuration(recorder.elapsedMs)} / {formatDuration(MAX_RECORDING_MS)}
          </span>
          <button type="button" onClick={recorder.stop} className="btn">
            Stop
          </button>
        </>
      ) : recorder.status === "transcribing" ? (
        <span className="text-muted">Transcribing...</span>
      ) : (
        <button type="button" onClick={() => void recorder.start()} disabled={disabled} className="btn btn-secondary">
          <MicrophoneIcon />
          {takeCount > 0 ? "Record more" : firstLabel}
        </button>
      )}
      {takeCount > 0 && (
        <span className="text-muted">
          {takeCount === 1
            ? `1 new recording (${formatDuration(recorder.takes[0]?.durationMs ?? 0)}) will be saved when you press Save.`
            : `${takeCount} new recordings will be saved when you press Save.`}
        </span>
      )}
    </div>
    <SpeakerAndIdeas recorder={recorder} disabled={disabled} />
    </div>
  );
}

function SpeakerAndIdeas({ recorder, disabled }: { recorder: BrowserRecorder; disabled?: boolean }) {
  const [speakerOpen, setSpeakerOpen] = useState(false);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [knownNames, setKnownNames] = useState<string[]>([]);

  // Names used before, loaded once when the box is first opened.
  useEffect(() => {
    if (!speakerOpen) return;
    let cancelled = false;
    void listSpeakers(createClient()).then((names) => {
      if (!cancelled) setKnownNames(names);
    });
    return () => {
      cancelled = true;
    };
  }, [speakerOpen]);

  const name = recorder.speaker.trim();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <button
          type="button"
          className="link"
          aria-expanded={speakerOpen}
          onClick={() => setSpeakerOpen((open) => !open)}
        >
          {name ? `Told by ${name}` : "Who’s telling it?"}
        </button>
        <button type="button" className="link" aria-expanded={ideasOpen} onClick={() => setIdeasOpen((open) => !open)}>
          {ideasOpen ? "Hide ideas" : "Need ideas?"}
        </button>
      </div>

      {speakerOpen && (
        <div className="flex flex-col gap-2 border-l-4 border-line pl-4">
          <label className="flex flex-col gap-1">
            <span className="text-muted">Who&rsquo;s telling it? Their name goes with each new recording.</span>
            <input
              type="text"
              value={recorder.speaker}
              onChange={(event) => recorder.setSpeaker(event.target.value)}
              placeholder="e.g. Aunt Mary, or Me"
              maxLength={MAX_SPEAKER_LENGTH}
              readOnly={disabled}
              className="input"
            />
          </label>
          {knownNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">Used before:</span>
              {knownNames.map((known) => (
                <button
                  key={known}
                  type="button"
                  className="btn btn-secondary py-1 text-base"
                  aria-pressed={known === name}
                  onClick={() => recorder.setSpeaker(known)}
                  disabled={disabled}
                >
                  {known}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {ideasOpen && (
        <ul className="flex flex-col gap-1 border-l-4 border-line pl-4 font-serif text-lg">
          {RECORDING_PROMPTS.map((prompt) => (
            <li key={prompt}>{prompt}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
