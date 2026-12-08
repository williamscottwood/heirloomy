"use client";

import { MAX_RECIPIENT_LENGTH, MAX_WISH_NOTE_LENGTH, WISH_ACTIONS, type Wish, newWish } from "@app/shared";
import { useState } from "react";

/**
 * "+ Add a wish" on the New and Edit pages: what should happen to it (four
 * large choices), who should have it, and an optional note. Saved with the
 * page's Save button. Already open when the entry has a wish (or with startOpen).
 */
export function WishFields({
  wish,
  onChange,
  disabled,
  startOpen = false,
}: {
  wish: Wish | null;
  onChange: (wish: Wish | null) => void;
  disabled?: boolean;
  /** Open even without a wish (e.g. "Add a wish" from the challenge page). */
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(() => startOpen || wish !== null);

  if (!open) {
    return (
      <button type="button" className="link self-start" onClick={() => setOpen(true)} aria-expanded={false}>
        + Add a wish
      </button>
    );
  }

  return (
    <fieldset className="flex flex-col gap-3 border-l-4 border-accent pl-4">
      <legend className="font-serif text-xl font-semibold">Your wish for it</legend>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="What should happen to it?">
        <span className="text-muted">What should happen to it one day?</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {WISH_ACTIONS.map((choice) => {
            const chosen = wish?.action === choice.value;
            return (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={chosen}
                disabled={disabled}
                onClick={() => onChange(wish ? { ...wish, action: choice.value } : newWish(choice.value))}
                className={`btn justify-start ${chosen ? "" : "btn-secondary"}`}
              >
                {choice.label}
              </button>
            );
          })}
        </div>
      </div>

      {wish && (
        <>
          <label className="flex flex-col gap-1">
            <span className="text-muted">
              Who should have it? <span className="text-sm">(optional)</span>
            </span>
            <input
              type="text"
              value={wish.recipient ?? ""}
              onChange={(event) => onChange({ ...wish, recipient: event.target.value })}
              placeholder="e.g. Sarah, my granddaughter"
              maxLength={MAX_RECIPIENT_LENGTH}
              readOnly={disabled}
              className="input"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted">
              A note <span className="text-sm">(optional)</span>
            </span>
            <textarea
              value={wish.note ?? ""}
              onChange={(event) => onChange({ ...wish, note: event.target.value })}
              placeholder="e.g. She always admired it at Christmas."
              maxLength={MAX_WISH_NOTE_LENGTH}
              readOnly={disabled}
              rows={2}
              className="input font-serif"
            />
          </label>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={wish.family_can_see}
              onChange={(event) => onChange({ ...wish, family_can_see: event.target.checked })}
              disabled={disabled}
              className="mt-1 h-6 w-6 shrink-0 accent-accent"
            />
            <span>
              Let family see this wish
              <span className="block text-sm text-muted">
                Only relatives you share your album with. Off: only you see it.
              </span>
            </span>
          </label>
        </>
      )}

      <button
        type="button"
        className="link self-start text-sm"
        disabled={disabled}
        onClick={() => {
          onChange(null);
          setOpen(false);
        }}
      >
        {wish ? "Remove wish" : "Cancel"}
      </button>
    </fieldset>
  );
}
