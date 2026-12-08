import { albumTitle, countEntries, listEntriesWithPhotos, listFamilyAlbums, type EntryWithPhoto } from "@app/shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../../account-menu";
import { AlbumEntry } from "../../album-entry";
import { SiteFooter, SiteHeader } from "../../album-header";
import { ConfirmSubmit } from "../../family/confirm-button";
import { leaveFamilyAlbum } from "../../family/actions";
import { PhotoFrame } from "../../heirlooms";

/**
 * A family album shared with the signed-in user: /albums/<ownerId>.
 * Read-only: the owner's heirlooms, most important first, opening their
 * view pages (no Edit). Anyone who isn't a member gets a 404.
 */
export default function FamilyAlbumPage({ params }: PageProps<"/albums/[ownerId]">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-6 px-6 py-6">
        {/* params and the session cookie are request-time data, so they stream in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <FamilyAlbum params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function FamilyAlbum({ params }: { params: PageProps<"/albums/[ownerId]">["params"] }) {
  const { ownerId } = await params;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const albums = await listFamilyAlbums(supabase, user.id).catch(() => []);
  const album = albums.find((a) => a.ownerId === ownerId);
  if (!album) {
    notFound();
  }

  let entries: EntryWithPhoto[] = [];
  let error: string | null = null;
  const totalPromise = countEntries(supabase, ownerId).catch(() => null);
  try {
    entries = await listEntriesWithPhotos(supabase, { ownerId, sort: "importance" });
  } catch (err) {
    error = err instanceof Error ? err.message : "Couldn't load this album.";
  }
  const total = await totalPromise;

  return (
    <>
      <section className="flex w-full max-w-6xl flex-col gap-2" aria-labelledby="album-title">
        <Link href="/" className="link self-start">
          ← Back to your own album
        </Link>
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent">Shared with you</p>
        <h1 id="album-title" className="font-serif text-4xl font-semibold leading-tight">
          {albumTitle(album.ownerName)}
        </h1>
        {total !== null && (
          <p className="font-serif text-xl text-muted">
            {total} {total === 1 ? "heirloom" : "heirlooms"}, most important first
          </p>
        )}
      </section>

      <section className="flex w-full max-w-6xl flex-col gap-4 border-t border-line pt-4">
        {error && <p className="text-red-800">{error}</p>}
        {!error && entries.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-8 text-center text-muted">
            <PhotoFrame className="h-24 w-24 text-accent" />
            <p className="font-serif text-xl text-ink">Nothing here yet</p>
            <p>{album.ownerName} hasn&rsquo;t saved any heirlooms yet.</p>
          </div>
        )}
        <ul className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => (
            <AlbumEntry key={entry.id} entry={entry} />
          ))}
        </ul>
        <form action={leaveFamilyAlbum.bind(null, ownerId)} className="pt-4">
          <ConfirmSubmit
            label="Leave this album"
            question={`Stop seeing ${albumTitle(album.ownerName)}? You'd need a new invite to see it again.`}
            className="link text-sm"
          />
        </form>
      </section>
    </>
  );
}
