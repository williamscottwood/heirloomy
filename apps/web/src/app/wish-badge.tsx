"use client";

import { describeWish, type Wish } from "@app/shared";
import { useId, useRef } from "react";

/**
 * A small gift box on an heirloom's photo in the album grids, shown only when
 * it has a wish the viewer may see. Clicking it opens the wish in a dialog.
 */
export function WishBadge({ wish, title, className = "" }: { wish: Wish | null; title: string | null; className?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  if (!wish) {
    return null;
  }
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-haspopup="dialog"
        aria-label={title ? `See the wish for ${title}` : "See the wish for this heirloom"}
        title="See the wish"
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-coral bg-surface text-coral shadow-md hover:bg-coral-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <GiftIcon />
      </button>

      {/* Native modal dialog: Escape and Close shut it, and focus returns to the gift box. */}
      <dialog
        ref={dialogRef}
        aria-labelledby={headingId}
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/50"
        onClick={(event) => {
          // A click on the dim backdrop (outside the box) closes it too.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="flex flex-col gap-4 p-6">
          <h2 id={headingId} className="flex items-center gap-3 font-display text-2xl font-bold wrap-anywhere">
            <span className="shrink-0 text-coral">
              <GiftIcon />
            </span>
            {title ? `The wish for ${title}` : "The wish for this heirloom"}
          </h2>
          <div className="card card-coral flex flex-col gap-1 p-4 wrap-anywhere">
            <p className="text-xl">{describeWish(wish)}</p>
            {wish.note && <p className="italic text-muted whitespace-pre-line">{wish.note}</p>}
          </div>
          <form method="dialog" className="flex justify-end">
            <button type="submit" className="btn" autoFocus>
              Close
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}

function GiftIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 8h17v4h-17zM5 12v8.5h14V12M12 8v12.5" />
      <path d="M12 8C9 8 6.5 7 6.5 5.2 6.5 3 10.5 2.5 12 8c1.5-5.5 5.5-5 5.5-2.8C17.5 7 15 8 12 8z" />
    </svg>
  );
}
