"use client";

import { MAX_CAPTION_LENGTH, MAX_EXTRA_PHOTOS, type ExtraPhotoWithUrl } from "@app/shared";
import { useEffect, useRef, useState } from "react";

import { photoToJpeg } from "./entries/new/photo-to-jpeg";

/** A photo chosen on this page, shrunk and waiting for Save. */
export type PendingPhoto = { key: string; jpeg: Blob; previewUrl: string; caption: string };

/**
 * Extra photos on the New and Edit pages: "+ Add photos" (one or several
 * files), each shown small with an optional caption and Remove. New ones are
 * saved with the page's Save button. Saved ones (Edit page) can have their
 * captions changed (also saved with Save) or be removed straight away.
 */
export function ExtraPhotosEditor({
  saved = [],
  captions = {},
  onCaptionChange,
  onRemoveSaved,
  pending,
  onPendingChange,
  onMessage,
  disabled,
}: {
  saved?: ExtraPhotoWithUrl[];
  /** Captions being edited for saved photos, by photo id. */
  captions?: Record<string, string>;
  onCaptionChange?: (id: string, caption: string) => void;
  onRemoveSaved?: (photo: ExtraPhotoWithUrl) => void;
  pending: PendingPhoto[];
  onPendingChange: (pending: PendingPhoto[]) => void;
  onMessage: (message: string | null) => void;
  disabled?: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const room = MAX_EXTRA_PHOTOS - saved.length - pending.length;

  // Free the preview images when the page is left.
  const pendingRef = useRef(pending);
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  useEffect(() => () => pendingRef.current.forEach((photo) => URL.revokeObjectURL(photo.previewUrl)), []);

  async function addFiles(files: File[]) {
    onMessage(null);
    const chosen = files.slice(0, Math.max(0, room));
    if (files.length > chosen.length) {
      onMessage(`An heirloom can have up to ${MAX_EXTRA_PHOTOS} extra photos, so only ${chosen.length} were added.`);
    }
    setPreparing(true);
    const added: PendingPhoto[] = [];
    try {
      for (const file of chosen) {
        const jpeg = await photoToJpeg(file);
        added.push({ key: crypto.randomUUID(), jpeg, previewUrl: URL.createObjectURL(jpeg), caption: "" });
      }
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "Couldn't open that photo. Try another.");
    } finally {
      setPreparing(false);
      if (fileInput.current) fileInput.current.value = "";
      if (added.length > 0) onPendingChange([...pendingRef.current, ...added]);
    }
  }

  function removePending(photo: PendingPhoto) {
    URL.revokeObjectURL(photo.previewUrl);
    onPendingChange(pending.filter((p) => p.key !== photo.key));
  }

  const busy = disabled || preparing;
  const hasAny = saved.length + pending.length > 0;

  return (
    <div className="flex flex-col gap-3">
      {hasAny && (
        <ul className="flex flex-col gap-3" aria-label="Extra photos">
          {saved.map((photo) => (
            <PhotoRow
              key={photo.id}
              src={photo.url}
              caption={captions[photo.id] ?? photo.caption ?? ""}
              onCaption={(caption) => onCaptionChange?.(photo.id, caption)}
              onRemove={() => onRemoveSaved?.(photo)}
              disabled={busy}
            />
          ))}
          {pending.map((photo) => (
            <PhotoRow
              key={photo.key}
              src={photo.previewUrl}
              caption={photo.caption}
              onCaption={(caption) =>
                onPendingChange(pending.map((p) => (p.key === photo.key ? { ...p, caption } : p)))
              }
              onRemove={() => removePending(photo)}
              disabled={busy}
              isNew
            />
          ))}
        </ul>
      )}

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        id="extra-photos"
        onChange={(event) => void addFiles(Array.from(event.target.files ?? []))}
        disabled={busy || room <= 0}
      />
      {room > 0 ? (
        <label
          htmlFor="extra-photos"
          className={`link self-start ${busy ? "pointer-events-none opacity-50" : "cursor-pointer"}`}
        >
          {preparing ? "Preparing photos..." : hasAny ? "+ Add more photos" : "+ Add photos"}
        </label>
      ) : (
        <p className="text-sm text-muted">That&rsquo;s the most extra photos an heirloom can have ({MAX_EXTRA_PHOTOS}).</p>
      )}
    </div>
  );
}

function PhotoRow({
  src,
  caption,
  onCaption,
  onRemove,
  disabled,
  isNew,
}: {
  src: string | null;
  caption: string;
  onCaption: (caption: string) => void;
  onRemove: () => void;
  disabled?: boolean;
  isNew?: boolean;
}) {
  return (
    <li className="flex items-start gap-3">
      <div className="print shrink-0 p-1">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local preview or a short-lived signed URL
          <img src={src} alt="" className="h-20 w-20 object-cover" />
        ) : (
          <span className="block h-20 w-20 bg-line" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <input
          type="text"
          value={caption}
          onChange={(event) => onCaption(event.target.value)}
          placeholder="Caption (optional), e.g. maker's mark"
          aria-label="Photo caption, optional"
          maxLength={MAX_CAPTION_LENGTH}
          readOnly={disabled}
          className="input"
        />
        <div className="flex items-center gap-3 text-sm">
          {isNew && <span className="text-muted">Saved when you press Save</span>}
          <button type="button" className="link" onClick={onRemove} disabled={disabled}>
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
