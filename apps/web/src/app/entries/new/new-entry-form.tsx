"use client";

import {
  EMPTY_ENTRY_INFO,
  MAX_DESCRIPTION_LENGTH,
  createEntry,
  type ChallengeSlot,
  type EntryInfo,
  type Wish,
} from "@app/shared";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { createClient } from "@/lib/supabase/client";

import { DetailsFields, TitleField } from "../../entry-info-fields";
import { ExtraPhotosEditor, type PendingPhoto } from "../../extra-photos-editor";
import { ImportanceSlider } from "../../importance-slider";
import { WishFields } from "../../wish-fields";
import { PlayAllButton } from "../../play-all-button";
import { useBrowserRecorder } from "../../use-browser-recorder";
import { VoiceControls } from "../../voice-controls";

import { finishChallengeEntry } from "../../three-for-free/actions";
import { finishNewEntry } from "./actions";
import { photoToJpeg } from "./photo-to-jpeg";

type Photo = { jpeg: Blob; previewUrl: string };

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

/**
 * Add a photo, describe it by typing or by voice, and save. The browser
 * shrinks the photo and saves everything with the shared createEntry (the
 * same steps as the app; nothing is left half-saved if a step fails).
 */
export function NewEntryForm({ userId, pickSlot }: { userId: string; pickSlot: ChallengeSlot | null }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [description, setDescription] = useState("");
  const [importance, setImportance] = useState<number | null>(null);
  const [info, setInfo] = useState<EntryInfo>(EMPTY_ENTRY_INFO);
  const [extraPhotos, setExtraPhotos] = useState<PendingPhoto[]>([]);
  const [wish, setWish] = useState<Wish | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const recorder = useBrowserRecorder({
    onText: (text) => setDescription((previous) => (previous.trim() ? `${previous.trim()} ${text}` : text)),
    onMessage: setMessage,
  });
  const busy = saving || preparing || recorder.status !== "idle";

  // Free the preview image when it's replaced or the page is left.
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.previewUrl);
  }, [photo]);

  async function choosePhoto(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    setPreparing(true);
    try {
      const jpeg = await photoToJpeg(file);
      setPhoto({ jpeg, previewUrl: URL.createObjectURL(jpeg) });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't open that photo. Try another.");
    } finally {
      setPreparing(false);
      // Allows choosing the same file again after an error.
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function save() {
    if (!photo) return;
    setMessage(null);
    startSaving(async () => {
      let entryId: string;
      try {
        entryId = await createEntry(createClient(), {
          userId,
          photo: photo.jpeg,
          description,
          // Any take means some of the description came from voice.
          source: recorder.takes.length > 0 ? "voice" : "typed",
          importance,
          info,
          takes: recorder.takes,
          extraPhotos: extraPhotos.map((photo) => ({ photo: photo.jpeg, caption: photo.caption })),
          wish,
        });
      } catch (error) {
        // Keep the photo, text and recordings so Save can be pressed again.
        setMessage(error instanceof Error ? error.message : "Saving failed. Try again.");
        return;
      }
      if (pickSlot) {
        await finishChallengeEntry(pickSlot, entryId); // into the slot, back to the challenge
        return;
      }
      await finishNewEntry(); // back to the album
    });
  }

  const canSave = !!photo && description.trim().length > 0 && !busy;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      className="flex flex-col gap-3 w-full max-w-2xl"
    >
      {/* The photo: a print-style preview, or a large button to choose one. */}
      <input
        ref={fileInput}
        id="photo"
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => void choosePhoto(event.target.files?.[0])}
        disabled={busy}
      />
      {photo ? (
        <div className="flex flex-col gap-3">
          <div className="print">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (blob: URL), not a served image */}
            <img src={photo.previewUrl} alt="The photo you chose" className="print-photo max-h-[55vh] object-contain" />
          </div>
          <label htmlFor="photo" className={`btn btn-secondary self-start ${busy ? "pointer-events-none opacity-50" : "cursor-pointer"}`}>
            <CameraIcon />
            Choose a different photo
          </label>
        </div>
      ) : (
        <label
          htmlFor="photo"
          className={`print flex flex-col items-center justify-center gap-3 py-10 text-center ${busy ? "opacity-60" : "cursor-pointer hover:bg-paper"}`}
        >
          <span className="text-accent">
            <CameraIcon />
          </span>
          <span className="btn">{preparing ? "Preparing photo..." : "Choose a photo"}</span>
          <span className="text-muted">On a phone you can also take a new one.</span>
        </label>
      )}

      <ImportanceSlider value={importance} onChange={setImportance} disabled={busy} />

      <TitleField info={info} onChange={setInfo} disabled={busy} />

      <div className="flex items-start gap-3">
        <textarea
          aria-label="Description"
          placeholder="Tell its story: what it is, where it came from, who it belonged to. Or press Record and say it."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={MAX_DESCRIPTION_LENGTH}
          required
          readOnly={busy}
          rows={4}
          className="input font-serif text-xl leading-relaxed flex-1"
        />
        <PlayAllButton sources={recorder.takes.map((take) => take.url)} disabled={busy} />
      </div>

      <VoiceControls recorder={recorder} disabled={saving || preparing} firstLabel="Record description" />

      <DetailsFields info={info} onChange={setInfo} disabled={busy} />

      <ExtraPhotosEditor pending={extraPhotos} onPendingChange={setExtraPhotos} onMessage={setMessage} disabled={busy} />

      <WishFields wish={wish} onChange={setWish} disabled={busy} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={!canSave} className="btn flex-1">
          {saving ? "Saving..." : "Save"}
        </button>
        <Link href="/" className="btn btn-secondary">
          Cancel
        </Link>
      </div>
      {!photo && description.trim() && !busy && <p className="text-muted">Choose a photo to save this entry.</p>}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
