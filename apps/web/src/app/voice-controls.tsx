"use client";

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
 * saying how many new recordings will be saved. Used on the New entry and
 * edit pages.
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
  );
}
