import { getEntryWithPhoto, nextRecordingPosition, ownerRecordings } from "@app/shared";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../../../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../../../album-header";
import { Recordings } from "../../../recordings";

import { EntryForm } from "../entry-form";

/** Editing an entry: /entries/<id>/edit. Viewing it is /entries/<id>. */
/**
 * ?from=challenge returns to the challenge page after Save (and Back);
 * &wish=open opens the wish fields straight away.
 */
export default function EditEntryPage({ params, searchParams }: PageProps<"/entries/[id]/edit">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-6">
        <PageTitle title="Edit entry" />
        {/* params and the session cookie are request-time data, so they stream
            in behind a boundary (required with Cache Components). */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <EntryEditor params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function EntryEditor({
  params,
  searchParams,
}: {
  params: PageProps<"/entries/[id]/edit">["params"];
  searchParams: PageProps<"/entries/[id]/edit">["searchParams"];
}) {
  const { id } = await params;
  const { from, wish: wishParam } = await searchParams;
  const fromChallenge = from === "challenge";
  const user = await getCurrentUser();
  const supabase = await createClient();
  // RLS returns nothing for another user's entry, so it 404s like a missing one.
  const entry = await getEntryWithPhoto(supabase, id);
  if (!entry) {
    notFound();
  }
  // Family members can view a shared entry but never edit it.
  if (entry.user_id !== user.id) {
    redirect(`/entries/${entry.id}`);
  }

  return (
    <div className="flex flex-col gap-3 w-full max-w-2xl">
      <Link href={fromChallenge ? "/three-for-free" : `/entries/${entry.id}`} className="link self-start">
        ← Back without saving
      </Link>
      {entry.photoUrl ? (
        <div className="print">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={entry.photoUrl} alt={entry.description} className="print-photo max-h-[60vh]" />
        </div>
      ) : (
        <div className="print">
          <div className="print-photo h-64" />
        </div>
      )}
      <EntryForm
        id={entry.id}
        userId={entry.user_id}
        nextPosition={nextRecordingPosition(entry.recordings)}
        description={entry.description}
        recordingUrls={ownerRecordings(entry).flatMap((r) => (r.audioUrl ? [r.audioUrl] : []))}
        importance={entry.importance}
        info={{ title: entry.title, original_owner: entry.original_owner, era: entry.era, origin: entry.origin }}
        extraPhotos={entry.extraPhotos}
        wish={entry.wish}
        returnTo={fromChallenge ? "challenge" : undefined}
        openWish={wishParam === "open"}
      >
        <p className="text-sm text-muted">
          {new Date(entry.created_at).toLocaleString()} · {entry.source}
        </p>
        <Recordings recordings={entry.recordings} entryId={entry.id} />
      </EntryForm>
    </div>
  );
}
