"use client";

import { THREE_FOR_FREE } from "@app/shared";
import { useRef, useState } from "react";

import { CameoBrooch } from "./heirlooms";

/**
 * PROTOTYPE ad for the "Three for Free" challenge: a small card whose
 * Details button opens a dialog explaining it. Nothing is saved; the real
 * feature comes with keepsake wishes. The X hides it until the page is
 * loaded again (deliberately not remembered).
 */
export function ThreeForFree({ className = "" }: { className?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [closed, setClosed] = useState(false);
  if (closed) {
    return null;
  }

  return (
    <aside
      className={`print relative flex items-center gap-4 border-t-4 border-t-accent p-4 pr-12 ${className}`}
      aria-labelledby="three-for-free-title"
    >
      <button
        type="button"
        onClick={() => setClosed(true)}
        aria-label="Close the Three for Free challenge"
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-line/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
        </svg>
      </button>
      <CameoBrooch className="w-12 h-12 shrink-0 text-accent" />
      <div className="flex flex-col items-start gap-1">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Challenge</p>
        <h2 id="three-for-free-title" className="font-serif text-xl font-semibold leading-tight">
          {THREE_FOR_FREE.title}
        </h2>
        <p className="leading-snug">{THREE_FOR_FREE.teaser}</p>
        <button type="button" className="link" onClick={() => dialogRef.current?.showModal()}>
          {THREE_FOR_FREE.detailsButton}
        </button>
      </div>

      {/* Native modal dialog: Escape and the Close button close it, and focus
          returns to the Details button afterwards. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="three-for-free-dialog-title"
        className="m-auto w-[min(36rem,calc(100%-2rem))] rounded border border-line bg-print p-0 text-ink shadow-xl backdrop:bg-ink/50"
        onClick={(event) => {
          // A click on the dim backdrop (outside the box) closes it too.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="flex flex-col gap-4 border-t-4 border-t-accent p-6">
          <div className="flex items-center gap-3">
            <CameoBrooch className="w-10 h-10 shrink-0 text-accent" />
            <h2 id="three-for-free-dialog-title" className="font-serif text-2xl font-semibold">
              The {THREE_FOR_FREE.title} challenge
            </h2>
          </div>
          <p className="leading-relaxed">{THREE_FOR_FREE.intro}</p>
          <ol className="flex flex-col gap-2 pl-6 list-decimal leading-snug">
            {THREE_FOR_FREE.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="text-sm text-muted">{THREE_FOR_FREE.note}</p>
          <form method="dialog" className="flex justify-end">
            <button type="submit" className="btn" autoFocus>
              {THREE_FOR_FREE.close}
            </button>
          </form>
        </div>
      </dialog>
    </aside>
  );
}
