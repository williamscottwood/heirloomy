"use client";

import {
  MAX_DESCRIPTION_LENGTH,
  addExtraPhotos,
  cleanCaption,
  cleanEntryInfo,
  deleteExtraPhoto,
  nextPhotoPosition,
  sameWish,
  removeUploadedTakes,
  updatePhotoCaptions,
  uploadTakes,
  type EntryInfo,
  type ExtraPhotoWithUrl,
  type NewRecording,
  type Wish,
} from "@app/shared";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition, type ReactNode } from "react";

import { createClient } from "@/lib/supabase/client";

import { DetailsFields, TitleField } from "../../entry-info-fields";
import { ExtraPhotosEditor, type PendingPhoto } from "../../extra-photos-editor";
import { ImportanceSlider } from "../../importance-slider";
import { WishFields } from "../../wish-fields";
import { PlayAllButton } from "../../play-all-button";
import { useBrowserRecorder } from "../../use-browser-recorder";
import { VoiceControls } from "../../voice-controls";

import { removeEntry, saveEntryEdits, type EntryFormState } from "./actions";

const initialState: EntryFormState = { message: null };

export function EntryForm({
  id,
  userId,
  description: savedDescription,
  importance: savedImportance,
  info: savedInfo,
  extraPhotos,
  wish: savedWish,
  recordingUrls,
  nextPosition,
  returnTo,
  openWish = false,
  children,
}: {
  id: string;
  userId: string;
  description: string;
  importance: number | null;
  /** Title and details as saved. */
  info: EntryInfo;
  /** Saved extra photos, in order. */
  extraPhotos: ExtraPhotoWithUrl[];
  /** The saved keepsake wish, if any. */
  wish: Wish | null;
  /** Signed URLs of the entry's recordings, in order; empty for typed entries. */
  recordingUrls: string[];
  /** Position for the first new recording, after the existing ones. */
  nextPosition: number;
  /** Where Save goes afterwards: the view page, or the challenge page. */
  returnTo?: "challenge";
  /** Open the wish fields straight away. */
  openWish?: boolean;
  /** Shown between the importance slider and the description (date, recordings). */
  children?: ReactNode;
}) {
  const [description, setDescription] = useState(savedDescription);
  const [importance, setImportance] = useState(savedImportance);
  const [info, setInfo] = useState<EntryInfo>(savedInfo);
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [wish, setWish] = useState<Wish | null>(savedWish);
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [removingPhoto, startRemovingPhoto] = useTransition();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [deleteState, deleteAction, deleting] = useActionState(removeEntry.bind(null, id), initialState);

  // New takes: their text is added to the description for editing; the audio
  // is saved only when Save is pressed.
  const recorder = useBrowserRecorder({
    onText: (text) => setDescription((previous) => (previous.trim() ? `${previous.trim()} ${text}` : text)),
    onMessage: setMessage,
  });
  const recording = recorder.status !== "idle";
  const busy = saving || deleting || recording || removingPhoto;

  // Saved photos whose caption was changed on this page.
  const captionChanges = extraPhotos.flatMap((photo) => {
    const edited = captions[photo.id];
    return edited !== undefined && cleanCaption(edited) !== photo.caption ? [{ id: photo.id, caption: edited }] : [];
  });

  function removeSavedPhoto(photo: ExtraPhotoWithUrl) {
    if (!window.confirm("Remove this photo? This can't be undone.")) return;
    setMessage(null);
    startRemovingPhoto(async () => {
      try {
        await deleteExtraPhoto(createClient(), photo.id);
        router.refresh(); // reload the page's saved photos
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Removing the photo failed. Try again.");
      }
    });
  }

  function save() {
    setMessage(null);
    startSaving(async () => {
      const supabase = createClient();
      // Photos first. Once added they're saved, so they leave the page's
      // list: pressing Save again after a later failure won't add them twice.
      try {
        if (pendingPhotos.length > 0) {
          await addExtraPhotos(supabase, {
            userId,
            entryId: id,
            photos: pendingPhotos.map((photo) => ({ photo: photo.jpeg, caption: photo.caption })),
            firstPosition: nextPhotoPosition(extraPhotos),
          });
          pendingPhotos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
          setPendingPhotos([]);
        }
        await updatePhotoCaptions(supabase, captionChanges);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Saving the photos failed. Try again.");
        return;
      }
      let uploaded: NewRecording[] = [];
      try {
        uploaded = await uploadTakes(supabase, {
          userId,
          entryId: id,
          takes: recorder.takes,
          firstPosition: nextPosition,
        });
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Saving the recordings failed. Try again.");
        return;
      }
      // Redirects to the view page (or the challenge) when everything is saved.
      const result = await saveEntryEdits(id, { description, importance, info, wish }, uploaded, returnTo);
      if (result.message) {
        await removeUploadedTakes(supabase, uploaded);
        setMessage(result.message);
      }
    });
  }

  const changed =
    description.trim() !== savedDescription ||
    importance !== savedImportance ||
    JSON.stringify(cleanEntryInfo(info)) !== JSON.stringify(cleanEntryInfo(savedInfo)) ||
    pendingPhotos.length > 0 ||
    !sameWish(wish, savedWish) ||
    captionChanges.length > 0 ||
    recorder.takes.length > 0;

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Outside the Save form: the recordings list has its own Delete forms. */}
      <ImportanceSlider value={importance} onChange={setImportance} disabled={busy} />
      {children}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="flex flex-col gap-3"
      >
        <TitleField info={info} onChange={setInfo} disabled={busy} />
        <div className="flex items-start gap-3">
          <textarea
            name="description"
            aria-label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={MAX_DESCRIPTION_LENGTH}
            required
            readOnly={busy}
            rows={4}
            className="input font-serif text-xl leading-relaxed flex-1"
          />
          <PlayAllButton
            sources={[...recordingUrls, ...recorder.takes.map((take) => take.url)]}
            disabled={busy}
          />
        </div>

        {/* Voice: record another take; its words are added to the description. */}
        <VoiceControls
          recorder={recorder}
          disabled={saving || deleting}
          firstLabel={recordingUrls.length > 0 ? "Add a recording" : "Record description"}
        />

        <DetailsFields info={info} onChange={setInfo} disabled={busy} />

        <WishFields wish={wish} onChange={setWish} disabled={busy} startOpen={openWish} />

        <ExtraPhotosEditor
          saved={extraPhotos}
          captions={captions}
          onCaptionChange={(photoId, caption) => setCaptions((current) => ({ ...current, [photoId]: caption }))}
          onRemoveSaved={removeSavedPhoto}
          pending={pendingPhotos}
          onPendingChange={setPendingPhotos}
          onMessage={setMessage}
          disabled={busy}
        />

        <button type="submit" disabled={busy || !changed || !description.trim()} className="btn">
          {saving ? "Saving..." : "Save"}
        </button>
      </form>

      <form
        action={deleteAction}
        onSubmit={(event) => {
          if (!window.confirm("Delete this entry? The photo, description and any voice recordings will be removed. This can't be undone.")) {
            event.preventDefault();
          }
        }}
      >
        <button type="submit" disabled={busy} className="btn btn-danger w-full">
          {deleting ? "Deleting..." : "Delete entry"}
        </button>
      </form>

      {message && <p role="status">{message}</p>}
      {deleteState.message && <p>{deleteState.message}</p>}
    </div>
  );
}
