import {
  canLetThemKnow,
  familyMemories,
  getEntryInvite,
  getEntryWithPhoto,
  lastOwnerName,
  listFamilyAlbums,
  nextRecordingPosition,
  ownerRecordings,
} from "@app/shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../../account-menu";
import { EntryDetailsList } from "../../entry-details-list";
import { WishBox } from "../../wish-box";
import { SiteFooter, SiteHeader } from "../../album-header";
import { ImportanceNumber } from "../../importance-number";
import { PhotoGallery } from "../../photo-gallery";
import { PlayAllButton } from "../../play-all-button";
import { FamilyMemories } from "../../family-memories";
import { Recordings } from "../../recordings";

import { AddMemory } from "./add-memory";
import { LetThemKnow } from "./let-them-know";

/**
 * One heirloom, read-only: /entries/<id>. A calm page to look and listen;
 * changes happen on /entries/<id>/edit. Shows only what has been filled in.
 */
export default function EntryPage({ params }: PageProps<"/entries/[id]">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-6">
        {/* params and the session cookie are request-time data, so they stream
            in behind a boundary (required with Cache Components). */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <EntryView params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function EntryView({ params }: { params: PageProps<"/entries/[id]">["params"] }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const supabase = await createClient();
  // RLS returns nothing for another user's entry, so it 404s like a missing one.
  const entry = await getEntryWithPhoto(supabase, id);
  if (!entry) {
    notFound();
  }
  // Someone else's entry is only readable through a shared family album, or
  // when it was shared on its own with "Let them know" (RLS).
  const mine = entry.user_id === user.id;
  // The owner's own takes play beside the story; relatives' memories are
  // listed separately under Family memories.
  const own = ownerRecordings(entry);
  const memories = familyMemories(entry);
  const recordingUrls = own.flatMap((r) => (r.audioUrl ? [r.audioUrl] : []));
  const count = own.length;
  // For a relative: the name the owner gave them, to fill in "Who's telling it?".
  const membership = mine
    ? undefined
    : (await listFamilyAlbums(supabase, user.id).catch(() => [])).find((a) => a.ownerId === entry.user_id);
  // For the owner: who this heirloom is shared with, if anyone.
  const [invite, savedOwnerName] = mine
    ? await Promise.all([
        getEntryInvite(supabase, entry.id).catch(() => null),
        lastOwnerName(supabase, user.id).catch(() => null),
      ])
    : [null, null];

  return (
    <article className="flex flex-col gap-4 w-full max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={membership ? `/albums/${entry.user_id}` : "/"} className="link">
          {membership ? "← Back to the family album" : "← Back to your heirlooms"}
        </Link>
        {/* Family members (view-only) get no Edit button. */}
        {mine && (
          <Link href={`/entries/${entry.id}/edit`} className="btn">
            <PencilIcon />
            Edit
          </Link>
        )}
      </div>

      {entry.title && <h1 className="font-display text-3xl font-bold leading-tight">{entry.title}</h1>}

      <div className="card relative">
        {entry.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.photoUrl} alt={entry.title ?? entry.description} className="card-photo max-h-[65vh]" />
        ) : (
          <div className="card-photo h-64" />
        )}
        <ImportanceNumber importance={entry.importance} className="absolute left-5 top-5" />
      </div>

      <PhotoGallery photos={entry.extraPhotos} />

      <div className="flex items-start gap-4">
        <p className="flex-1 text-xl leading-relaxed whitespace-pre-line">{entry.description}</p>
        <PlayAllButton sources={recordingUrls} />
      </div>

      <EntryDetailsList info={entry} />

      <WishBox wish={entry.wish} ownerView={mine} invite={invite} />
      {mine && (invite || canLetThemKnow(entry.wish)) && (
        <LetThemKnow
          entryId={entry.id}
          recipient={canLetThemKnow(entry.wish) ? entry.wish.recipient : null}
          savedOwnerName={savedOwnerName}
          invite={invite}
        />
      )}

      <p className="text-sm text-muted">Added {new Date(entry.created_at).toLocaleDateString()}</p>

      {/* The separate players stay tucked away until asked for. */}
      {count > 0 && (
        <details className="group">
          <summary className="link w-fit cursor-pointer list-none">
            <span className="group-open:hidden">Show {count === 1 ? "the recording" : `recordings (${count})`}</span>
            <span className="hidden group-open:inline">Hide {count === 1 ? "the recording" : "recordings"}</span>
          </summary>
          <div className="pt-3">
            <Recordings recordings={own} />
          </div>
        </details>
      )}

      <FamilyMemories entryId={entry.id} memories={memories} viewerId={user.id} viewerIsOwner={mine} />
      {/* Only relatives the whole album is shared with can add memories. */}
      {membership && (
        <AddMemory
          entryId={entry.id}
          ownerId={entry.user_id}
          firstPosition={nextRecordingPosition(entry.recordings)}
          defaultSpeaker={membership.memberName}
        />
      )}
    </article>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" strokeLinejoin="round" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}
