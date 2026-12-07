import { listEntriesWithPhotos, type EntryWithPhoto } from "@app/shared";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { signOut } from "./actions";
import { AlbumHeader, HeirloomStory, TAGLINE } from "./album-header";
import { PhotoFrame, Teacup } from "./heirlooms";
import { PlayAllButton } from "./play-all-button";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="flex flex-col items-center gap-8 px-6 py-10">
      <AlbumHeader subtitle={TAGLINE} />
      <HeirloomStory />
      {/* Reads the session cookie and the ?q= search, which are request-time
          data, so it streams in behind a boundary. */}
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <SignedInHome searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SignedInHome({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  // Redirects to /login when signed out, before anything is fetched.
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { q } = await searchParams;
  const search = (typeof q === "string" ? q : "").trim();

  let entries: EntryWithPhoto[] = [];
  let error: string | null = null;
  try {
    entries = await listEntriesWithPhotos(supabase, { search });
  } catch (err) {
    error = err instanceof Error ? err.message : "Couldn't load entries.";
  }

  return (
    // Wide enough for three photos across; the controls stay a readable width.
    <div className="flex flex-col items-center gap-8 w-full max-w-6xl">
      <div className="flex flex-wrap items-center justify-center gap-4 text-muted">
        <p>Signed in as {user.email}</p>
        <form action={signOut}>
          <button type="submit" className="btn btn-secondary">
            Sign out
          </button>
        </form>
      </div>

      {/* A GET form: the search goes into the URL (/?q=teacup), so Back and
          bookmarks work. next/form makes it a client-side navigation. */}
      <Form action="/" className="flex flex-col sm:flex-row gap-3 w-full max-w-2xl" role="search">
        <label htmlFor="q" className="sr-only">
          Search descriptions
        </label>
        <input
          // key resets the box when the search changes, e.g. after Clear.
          key={search}
          id="q"
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Search descriptions, e.g. teacup"
          className="input flex-1"
        />
        <button type="submit" className="btn">
          Search
        </button>
      </Form>

      {search && !error && (
        <p className="text-muted -mt-4 w-full max-w-2xl">
          {entries.length > 0 &&
            `${entries.length === 1 ? "1 entry matches" : `${entries.length} entries match`} “${search}”. `}
          <Link href="/" className="link">
            Clear search
          </Link>
        </p>
      )}

      {error && <p>{error}</p>}
      {!error && search && entries.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-muted">
          <Teacup className="w-24 h-24 text-accent" />
          <p className="font-serif text-xl text-ink">Nothing found</p>
          <p>Try a different word, or check the spelling.</p>
        </div>
      )}
      {!error && !search && entries.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-muted">
          <PhotoFrame className="w-24 h-24 text-accent" />
          <p className="font-serif text-xl text-ink">Your album is empty</p>
          <p>Take a photo with the mobile app and it will appear here.</p>
        </div>
      )}

      {/* Three prints per row on a computer screen; two, then one, on
          narrower screens so the photos never get too small to see. */}
      <ul className="grid w-full gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry) => (
          <EntryItem key={entry.id} entry={entry} />
        ))}
      </ul>
    </div>
  );
}

function EntryItem({ entry }: { entry: EntryWithPhoto }) {
  const recordingUrls = entry.recordings.flatMap((r) => (r.audioUrl ? [r.audioUrl] : []));
  return (
    // Each entry looks like a print in an album, with its caption below.
    <li className="print flex flex-col gap-3">
      <div className="relative">
        {entry.photoUrl ? (
          // Plain <img>: signed URLs are short-lived and per-user, so Next's
          // image optimizer would add config without any benefit yet.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.photoUrl} alt={entry.description} className="print-photo aspect-square object-cover" />
        ) : (
          <div className="print-photo aspect-square" />
        )}
        {/* Plays this photo's recordings right here, without opening it. */}
        <PlayAllButton sources={recordingUrls} small className="absolute right-2 bottom-2" />
      </div>
      <div className="flex flex-col gap-2 px-1">
        <p className="font-serif text-lg leading-snug line-clamp-3">{entry.description}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-muted">{new Date(entry.created_at).toLocaleDateString()}</p>
          <Link href={`/entries/${entry.id}`} className="link text-sm">
            Edit or delete
          </Link>
        </div>
      </div>
    </li>
  );
}
