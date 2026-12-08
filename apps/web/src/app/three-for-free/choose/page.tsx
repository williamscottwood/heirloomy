import { getChallenge, listEntriesWithPhotos, parseChallengeSlot, type EntryWithPhoto } from "@app/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../../album-header";
import { ImportanceNumber } from "../../importance-number";

import { chooseForChallenge } from "../actions";

/**
 * Choosing a saved heirloom for a Three for Free slot:
 * /three-for-free/choose?slot=2. Most important first; ones already picked
 * for another slot are left out. Tapping one puts it in the slot.
 */
export default function ChoosePage({ searchParams }: PageProps<"/three-for-free/choose">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-6">
        <div className="w-full max-w-6xl">
          <Link href="/three-for-free" className="link">
            ← Back to Three for Free
          </Link>
        </div>
        {/* The session cookie and the URL are request-time data, so this streams in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <Choices searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Choices({ searchParams }: { searchParams: PageProps<"/three-for-free/choose">["searchParams"] }) {
  const user = await getCurrentUser();
  const { slot: slotParam, failed } = await searchParams;
  const slot = parseChallengeSlot(slotParam);
  if (!slot) {
    redirect("/three-for-free");
  }
  const supabase = await createClient();
  let entries: EntryWithPhoto[] = [];
  let error: string | null = null;
  try {
    const [all, challenge] = await Promise.all([
      listEntriesWithPhotos(supabase, { ownerId: user.id, sort: "importance" }),
      getChallenge(supabase),
    ]);
    const pickedElsewhere = new Set(challenge.picks.filter((p) => p.slot !== slot).map((p) => p.entryId));
    entries = all.filter((entry) => !pickedElsewhere.has(entry.id));
  } catch (err) {
    error = err instanceof Error ? err.message : "Couldn't load your heirlooms.";
  }

  return (
    <>
      <PageTitle title={`Choose treasure ${slot}`} />
      <p className="max-w-2xl text-center text-lg leading-snug">
        Tap the heirloom you want. Your most important ones are first.
      </p>
      <Link href={`/entries/new?pick=${slot}`} className="link">
        + Add a new one instead
      </Link>
      {failed && <p className="text-red-800">That couldn&rsquo;t be chosen. Try again.</p>}
      {error && <p className="text-red-800">{error}</p>}
      {!error && entries.length === 0 && (
        <p className="text-muted">No saved heirlooms to choose from yet. Add a new one instead.</p>
      )}
      <ul className="grid w-full max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry) => (
          <li key={entry.id}>
            <form action={chooseForChallenge.bind(null, slot, entry.id)} className="h-full">
              <button
                type="submit"
                className="print flex h-full w-full flex-col gap-2 p-3 text-left hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="relative block w-full">
                  {entry.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entry.photoUrl} alt="" className="print-photo aspect-square w-full object-cover" />
                  ) : (
                    <span className="print-photo block aspect-square w-full" />
                  )}
                  <ImportanceNumber importance={entry.importance} className="absolute left-2 top-2" />
                </span>
                <span className="font-serif text-lg font-semibold leading-snug line-clamp-2">
                  {entry.title ?? entry.description}
                </span>
              </button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
