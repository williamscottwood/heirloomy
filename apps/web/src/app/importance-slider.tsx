"use client";

import { MAX_IMPORTANCE, MIN_IMPORTANCE } from "@app/shared";

import { ImportanceNumber } from "./importance-number";

/**
 * "How important is this to your family?" as a 1-10 slider, with the chosen
 * number shown large beside the question. Empty (null) until the user moves
 * the slider; "Clear rating" empties it again. Used on the New entry and edit
 * pages, directly under the photo.
 */
export function ImportanceSlider({
  value,
  onChange,
  disabled,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  disabled?: boolean;
}) {
  // Touching an unrated slider rates it, even without moving it.
  function rateIfUnrated(target: HTMLInputElement) {
    if (value === null) onChange(Number(target.value));
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="importance" className="font-serif text-xl font-semibold">
          How important is this to your family?
        </label>
        {value === null ? (
          <span className="text-muted">Not rated yet</span>
        ) : (
          <ImportanceNumber importance={value} smallest={18} largest={30} />
        )}
      </div>
      <input
        id="importance"
        type="range"
        min={MIN_IMPORTANCE}
        max={MAX_IMPORTANCE}
        step={1}
        value={value ?? 5}
        data-unrated={value === null ? "" : undefined}
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerUp={(event) => rateIfUnrated(event.currentTarget)}
        onKeyUp={(event) => rateIfUnrated(event.currentTarget)}
        disabled={disabled}
        aria-valuetext={value === null ? "Not rated yet" : `${value} of 10`}
        className="importance-slider"
      />
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>1 · Not important</span>
        {value !== null && !disabled && (
          <button type="button" onClick={() => onChange(null)} className="link">
            Clear rating
          </button>
        )}
        <span>10 · Family treasure</span>
      </div>
    </div>
  );
}
