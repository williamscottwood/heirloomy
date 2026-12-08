"use client";

import { useRef, useState } from "react";

export type GalleryPhoto = { url: string | null; caption: string | null };

/**
 * A row of small thumbnails (extra photos of an heirloom). Clicking one
 * opens it large in a dialog with its caption, Previous / Next and Close.
 * Renders nothing when there are no photos.
 */
export function PhotoGallery({ photos }: { photos: GalleryPhoto[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);

  if (photos.length === 0) {
    return null;
  }
  const current = photos[Math.min(index, photos.length - 1)];

  function open(at: number) {
    setIndex(at);
    dialogRef.current?.showModal();
  }

  return (
    <section aria-label="More photos" className="flex flex-col gap-2">
      <ul className="flex flex-wrap gap-3">
        {photos.map((photo, at) => (
          <li key={at}>
            <button
              type="button"
              onClick={() => open(at)}
              className="print block p-1 hover:opacity-90"
              aria-label={`Open photo ${at + 1} of ${photos.length}${photo.caption ? `: ${photo.caption}` : ""}`}
            >
              {photo.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
                <img src={photo.url} alt="" className="h-24 w-24 object-cover" />
              ) : (
                <span className="block h-24 w-24 bg-line" />
              )}
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label="Photo"
        className="m-auto w-[min(56rem,calc(100%-2rem))] rounded border border-line bg-print p-0 text-ink shadow-xl backdrop:bg-ink/70"
        onClick={(event) => {
          // A click on the dim backdrop (outside the box) closes it too.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") setIndex((at) => (at + 1) % photos.length);
          if (event.key === "ArrowLeft") setIndex((at) => (at - 1 + photos.length) % photos.length);
        }}
      >
        <div className="flex flex-col gap-3 p-4">
          {current?.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
            <img src={current.url} alt={current.caption ?? `Photo ${index + 1}`} className="max-h-[70vh] w-full object-contain" />
          ) : (
            <div className="h-64 bg-line" />
          )}
          <p className="font-serif text-lg min-h-7">{current?.caption}</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {photos.length > 1 ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIndex((at) => (at - 1 + photos.length) % photos.length)}
                >
                  ← Previous
                </button>
                <span className="text-muted">
                  {index + 1} of {photos.length}
                </span>
                <button type="button" className="btn btn-secondary" onClick={() => setIndex((at) => (at + 1) % photos.length)}>
                  Next →
                </button>
              </div>
            ) : (
              <span />
            )}
            <form method="dialog">
              <button type="submit" className="btn">
                Close
              </button>
            </form>
          </div>
        </div>
      </dialog>
    </section>
  );
}
