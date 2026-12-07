import { listEntriesWithPhotos, type EntryWithPhoto } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { signOut } from "./actions";

export default function Home() {
  return (
    <main className="flex flex-col items-center gap-6 p-8">
      <h1 className="text-xl font-semibold">Photo app</h1>
      {/* Reads the session cookie, so it streams in behind a boundary. */}
      <Suspense fallback={<p>Loading...</p>}>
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
    <div className="flex flex-col items-center gap-6 w-full max-w-2xl">
      <div className="flex items-center gap-4">
        <p>Signed in as {user.email}</p>
        <form action={signOut}>
          <button type="submit" className="border rounded px-3 py-1">
            Sign out
          </button>
        </form>
      </div>

      {error && <p>{error}</p>}
      {!error && entries.length === 0 && <p>No entries yet. Add one from the mobile app.</p>}

      <ul className="flex flex-col gap-6 w-full">
        {entries.map((entry) => (
          <EntryItem key={entry.id} entry={entry} />
        ))}
      </ul>
    </div>
  );
}

function EntryItem({ entry }: { entry: EntryWithPhoto }) {
  return (
    // Photo spans the column so it is easy to see; text sits below.
    <li className="flex flex-col gap-3 border-b pb-6">
      {entry.photoUrl ? (
        // Plain <img>: signed URLs are short-lived and per-user, so Next's
        // image optimizer would add config without any benefit yet.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.photoUrl}
          alt={entry.description}
          className="w-full max-h-[640px] object-contain bg-gray-100 rounded"
        />
      ) : (
        <div className="w-full h-96 bg-gray-200 rounded" />
      )}
      <div className="flex flex-col gap-2">
        <p className="whitespace-pre-wrap">{entry.description}</p>
        <p className="text-sm text-gray-500">{new Date(entry.created_at).toLocaleString()}</p>
        <Link href={`/entries/${entry.id}`} className="underline text-sm">
          Edit or delete
        </Link>
      </div>
    </li>
  );
}
