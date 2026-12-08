"use client";

import { THREE_FOR_FREE } from "@app/shared";
import Link from "next/link";
import { useRef, useState } from "react";

import { CameoBrooch } from "./heirlooms";

/**
 * The "Three for Free" challenge card on the home page: how far along it is
 * and a button to the challenge page (/three-for-free); Details… opens a
 * dialog explaining it. The X hides it until the page is loaded again
 * (deliberately not remembered).
 */
export function ThreeForFree({
  className = "",
  picked,
  done,
}: {
  className?: string;
  /** How many slots are filled (0 to 3). */
  picked: number;
  /** How many picks are told and wished for (0 to 3). */
  done: number;
}) {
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
        {done >= 3 ? (
          <p className="leading-snug">{THREE_FOR_FREE.finished}</p>
        ) : picked === 0 ? (
          <p className="leading-snug">{THREE_FOR_FREE.teaser}</p>
        ) : (
          <ProgressMarks done={done} />
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href="/three-for-free" className="btn">
            {done >= 3 ? THREE_FOR_FREE.view : picked === 0 ? THREE_FOR_FREE.start : THREE_FOR_FREE.continue}
          </Link>
          <button type="button" className="link" onClick={() => dialogRef.current?.showModal()}>
            {THREE_FOR_FREE.detailsButton}
          </button>
        </div>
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

/** "2 of 3 done" with three small marks, filled for each one done. */
export function ProgressMarks({ done }: { done: number }) {
  return (
    <p className="flex items-center gap-2 font-semibold">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-accent ${i < done ? "bg-accent" : "bg-transparent"}`}
          />
        ))}
      </span>
      {done} of 3 done
    </p>
  );
}
