import {
  CHALLENGE_CHECKS,
  CHALLENGE_SLOTS,
  THREE_FOR_FREE,
  getChallenge,
  type ChallengePick,
  type ChallengeSlot,
} from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../album-header";
import { ImportanceNumber } from "../importance-number";
import { ProgressMarks } from "../three-for-free";

import { emptyChallengeSlot } from "./actions";

/**
 * The Three for Free challenge: /three-for-free. Three numbered slots; each
 * is empty (choose a saved heirloom or add a new one) or shows the pick
 * with its checklist: told why (a recording) and a wish. The buttons open
 * the edit page, whose Save comes back here.
 */
export default function ThreeForFreePage() {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-6">
        <div className="w-full max-w-6xl">
          <Link href="/" className="link">
            ← Back to your heirlooms
          </Link>
        </div>
        <PageTitle title={THREE_FOR_FREE.title} />
        <p className="max-w-2xl text-center text-lg leading-snug">{THREE_FOR_FREE.pageIntro}</p>
        {/* The session cookie is request-time data, so this streams in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <Slots />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Slots() {
  await getCurrentUser();
  let picks: ChallengePick[] = [];
  let doneCount = 0;
  let error: string | null = null;
  try {
    ({ picks, doneCount } = await getChallenge(await createClient(), { photos: true }));
  } catch (err) {
    error = err instanceof Error ? err.message : "Couldn't load the challenge.";
  }
  if (error) {
    return <p className="text-red-800">{error}</p>;
  }

  return (
    <>
      {doneCount >= 3 ? (
        <p className="font-serif text-xl font-semibold text-accent">{THREE_FOR_FREE.finished}</p>
      ) : (
        <ProgressMarks done={doneCount} />
      )}
      <ol className="grid w-full max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {CHALLENGE_SLOTS.map((slot) => {
          const pick = picks.find((p) => p.slot === slot);
          return (
            <li key={slot} className="print flex flex-col gap-3 p-4">
              <h2 className="font-serif text-2xl font-semibold">
                <span className="text-accent">{slot}.</span> {SLOT_NAMES[slot]}
              </h2>
              {pick ? <FilledSlot pick={pick} /> : <EmptySlot slot={slot} />}
            </li>
          );
        })}
      </ol>
    </>
  );
}

const SLOT_NAMES: Record<ChallengeSlot, string> = {
  1: "First treasure",
  2: "Second treasure",
  3: "Third treasure",
};

function EmptySlot({ slot }: { slot: ChallengeSlot }) {
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-3 border-2 border-dashed border-line p-4">
      <Link href={`/three-for-free/choose?slot=${slot}`} className="btn">
        Choose from your heirlooms
      </Link>
      <Link href={`/entries/new?pick=${slot}`} className="link">
        + Add a new one
      </Link>
    </div>
  );
}

function FilledSlot({ pick }: { pick: ChallengePick }) {
  const edit = `/entries/${pick.entryId}/edit?from=challenge`;
  return (
    <>
      <Link href={`/entries/${pick.entryId}`} className="relative block">
        {pick.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pick.photoUrl} alt={pick.title ?? pick.description} className="print-photo aspect-square w-full object-cover" />
        ) : (
          <div className="print-photo aspect-square w-full" />
        )}
        <ImportanceNumber importance={pick.importance} className="absolute left-2 top-2" />
      </Link>
      <p className="font-serif text-lg font-semibold leading-snug line-clamp-2">{pick.title ?? pick.description}</p>
      <ul className="flex flex-col gap-2">
        <Check done={pick.toldWhy} doneText={CHALLENGE_CHECKS.toldWhy.done} todoText={CHALLENGE_CHECKS.toldWhy.todo} href={edit} />
        <Check
          done={pick.hasWish}
          doneText={CHALLENGE_CHECKS.hasWish.done}
          todoText={CHALLENGE_CHECKS.hasWish.todo}
          href={`${edit}&wish=open`}
        />
      </ul>
      <form action={emptyChallengeSlot.bind(null, pick.slot)} className="mt-auto">
        <button type="submit" className="link text-sm">
          Swap for another
        </button>
      </form>
    </>
  );
}

function Check({ done, doneText, todoText, href }: { done: boolean; doneText: string; todoText: string; href: string }) {
  if (done) {
    return (
      <li className="flex items-center gap-2">
        <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>{doneText}</span>
        <span className="sr-only">(done)</span>
      </li>
    );
  }
  return (
    <li>
      <Link href={href} className="btn btn-secondary w-full justify-center">
        {todoText}
      </Link>
    </li>
  );
}
