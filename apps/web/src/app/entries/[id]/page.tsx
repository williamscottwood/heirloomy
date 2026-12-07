import { getEntryWithPhoto } from "@app/shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { EntryForm } from "./entry-form";

export default function EntryPage({ params }: PageProps<"/entries/[id]">) {
  return (
    <main className="flex flex-col items-center gap-6 p-8">
      <div className="flex items-center gap-4 w-full max-w-2xl">
        <Link href="/" className="underline">
          Back
        </Link>
        <h1 className="text-xl font-semibold">Entry</h1>
      </div>
      {/* params and the session cookie are request-time data, so they stream
          in behind a boundary (required with Cache Components). */}
      <Suspense fallback={<p>Loading...</p>}>
        <EntryEditor params={params} />
      </Suspense>
    </main>
  );
}

async function EntryEditor({ params }: { params: PageProps<"/entries/[id]">["params"] }) {
  const { id } = await params;
  await getCurrentUser();
  const supabase = await createClient();
  // RLS returns nothing for another user's entry, so it 404s like a missing one.
  const entry = await getEntryWithPhoto(supabase, id);
  if (!entry) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-4 w-full max-w-2xl">
      {entry.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={entry.photoUrl} alt={entry.description} className="w-full max-h-[480px] object-contain bg-gray-100 rounded" />
      ) : (
        <div className="w-full h-64 bg-gray-200 rounded" />
      )}
      <p className="text-sm text-gray-500">
        {new Date(entry.created_at).toLocaleString()} · {entry.source}
      </p>
      <EntryForm id={entry.id} description={entry.description} />
    </div>
  );
}
