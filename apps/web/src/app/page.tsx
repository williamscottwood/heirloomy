import { listEntriesWithPhotos, type EntryWithPhoto } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { signOut } from "./actions";
import { AlbumHeader } from "./album-header";
import { PhotoFrame } from "./heirlooms";

export default function Home() {
  return (
    <main className="flex flex-col items-center gap-8 px-6 py-10">
      <AlbumHeader subtitle="Your photos and the stories behind them" />
      {/* Reads the session cookie, so it streams in behind a boundary. */}
      <Suspense fallback={<p className="text-muted">Loading...</p>}>
        <SignedInHome />
      </Suspense>
    </main>
  );
}

async function SignedInHome() {
  // Redirects to /login when signed out, before anything is fetched.
  const user = await getCurrentUser();
  const supabase = await createClient();

  let entries: EntryWithPhoto[] = [];
  let error: string | null = null;
  try {
    entries = await listEntriesWithPhotos(supabase);
  } catch (err) {
    error = err instanceof Error ? err.message : "Couldn't load entries.";
  }

  return (
    <div className="flex flex-col items-center gap-8 w-full max-w-2xl">
      <div className="flex flex-wrap items-center justify-center gap-4 text-muted">
        <p>Signed in as {user.email}</p>
        <form action={signOut}>
          <button type="submit" className="btn btn-secondary">
            Sign out
          </button>
        </form>
      </div>

      {error && <p>{error}</p>}
      {!error && entries.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-muted">
          <PhotoFrame className="w-24 h-24 text-accent" />
          <p className="font-serif text-xl text-ink">Your album is empty</p>
          <p>Take a photo with the mobile app and it will appear here.</p>
        </div>
      )}

      <ul className="flex flex-col gap-10 w-full">
        {entries.map((entry) => (
          <EntryItem key={entry.id} entry={entry} />
        ))}
      </ul>
    </div>
  );
}

function EntryItem({ entry }: { entry: EntryWithPhoto }) {
  return (
    // Each entry looks like a print in an album, with its caption below.
    <li className="print flex flex-col gap-4">
      {entry.photoUrl ? (
        // Plain <img>: signed URLs are short-lived and per-user, so Next's
        // image optimizer would add config without any benefit yet.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={entry.photoUrl} alt={entry.description} className="print-photo max-h-[640px]" />
      ) : (
        <div className="print-photo h-96" />
      )}
      <div className="flex flex-col gap-2 px-1">
        <p className="font-serif text-xl leading-relaxed whitespace-pre-wrap">{entry.description}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-muted">{new Date(entry.created_at).toLocaleString()}</p>
          <Link href={`/entries/${entry.id}`} className="link text-sm">
            Edit or delete
          </Link>
        </div>
      </div>
    </li>
  );
}
