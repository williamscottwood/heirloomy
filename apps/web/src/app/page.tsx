import {
  FILTER_OPTIONS,
  SORT_OPTIONS,
  countEntries,
  getChallenge,
  listEntriesWithPhotos,
  parseFilter,
  parseSort,
  type EntryWithPhoto,
} from "@app/shared";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "./account-menu";
import { AutoSubmitSelect } from "./auto-submit-select";
import { SiteFooter, SiteHeader, TAGLINE } from "./album-header";
import { PhotoFrame, Teacup } from "./heirlooms";
import { ImportanceNumber } from "./importance-number";
import { PlayAllButton } from "./play-all-button";
import { SeeMoreText } from "./see-more";
import { ThreeForFree } from "./three-for-free";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      {/* Signed in, the long introduction (kept on the login page) gives way
          to a compact row, so the photos start near the top of the screen. */}
      <main className="flex flex-1 flex-col items-center gap-6 px-6 py-6">
        {/* Reads the session cookie and the ?q= search, which are request-time
            data, so it streams in behind a boundary. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <SignedInHome searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function SignedInHome({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  // Redirects to /login when signed out, before anything is fetched.
  await getCurrentUser();
  const supabase = await createClient();
  const { q, sort: sortParam, show } = await searchParams;
  const search = (typeof q === "string" ? q : "").trim();
  const sort = parseSort(sortParam);
  const filter = parseFilter(show);
  const narrowed = !!search || filter !== "all";

  let entries: EntryWithPhoto[] = [];
  let error: string | null = null;
  // The total is only a nice-to-have: if counting fails, the line is left out.
  const totalPromise = countEntries(supabase).catch(() => null);
  // The challenge card just shows "not started" if its progress fails to load.
  const challengePromise = getChallenge(supabase).catch(() => null);
  try {
    entries = await listEntriesWithPhotos(supabase, { search, sort, filter });
  } catch (err) {
    error = err instanceof Error ? err.message : "Couldn't load entries.";
  }
  const [total, challenge] = await Promise.all([totalPromise, challengePromise]);

  return (
    <>
    {/* Compact top: how many heirlooms are saved, and the challenge card. */}
    <section className="grid w-full max-w-6xl gap-4 lg:grid-cols-5 lg:items-center" aria-labelledby="album-count">
      <div className="flex flex-col gap-1 lg:col-span-3">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent">Your family album</p>
        <h1 id="album-count" className="font-serif text-3xl font-semibold leading-tight">
          {total === null ? (
            "Your heirlooms"
          ) : (
            <>
              <span className="text-5xl text-accent">{total}</span>{" "}
              {total === 1 ? "heirloom" : "heirlooms"} saved
            </>
          )}
        </h1>
        <p className="hidden sm:block font-serif text-lg leading-snug text-muted">{TAGLINE}</p>
      </div>
      <ThreeForFree
        className="lg:col-span-2"
        picked={challenge?.picks.length ?? 0}
        done={challenge?.doneCount ?? 0}
      />
    </section>

    {/* Wide enough for three photos across; the controls stay a readable width. */}
    <section className="flex flex-col gap-4 w-full max-w-6xl border-t border-line pt-4" aria-labelledby="your-heirlooms">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <h2 id="your-heirlooms" className="font-serif text-3xl font-semibold">
            Your heirlooms
          </h2>
          <Link href="/entries/new" className="btn">
            <PlusIcon />
            Add an heirloom
          </Link>
        </div>

      {/* A GET form: search, sort and filter go into the URL
          (/?q=teacup&sort=importance&show=8), so Back and bookmarks work.
          next/form makes it a client-side navigation. */}
      <Form action="/" className="flex flex-col gap-2 w-full lg:max-w-2xl" role="search">
        <div className="flex flex-col sm:flex-row gap-3">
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
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex items-center gap-2">
            <span className="text-muted">Sort</span>
            <AutoSubmitSelect key={`sort-${sort}`} name="sort" defaultValue={sort} className="input w-auto py-1">
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </AutoSubmitSelect>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">Show</span>
            <AutoSubmitSelect key={`show-${filter}`} name="show" defaultValue={filter} className="input w-auto py-1">
              {FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </AutoSubmitSelect>
          </label>
        </div>
      </Form>
      </div>

      {narrowed && !error && (
        <p className="text-muted">
          {entries.length > 0 &&
            `${entries.length === 1 ? "1 entry" : `${entries.length} entries`}${search ? ` match “${search}”` : ""}. `}
          <Link href="/" className="link">
            {search ? "Clear search" : "Show all"}
          </Link>
        </p>
      )}

      {error && <p>{error}</p>}
      {!error && narrowed && entries.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-muted">
          <Teacup className="w-24 h-24 text-accent" />
          <p className="font-serif text-xl text-ink">Nothing found</p>
          <p>
            {search
              ? "Try a different word, or check the spelling."
              : filter === "unrated"
                ? "Every entry has a rating."
                : "No entries are rated that highly yet."}
          </p>
        </div>
      )}
      {!error && !narrowed && entries.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-muted">
          <PhotoFrame className="w-24 h-24 text-accent" />
          <p className="font-serif text-xl text-ink">Your album is empty</p>
          <p>
            Press <strong className="text-ink">Add an heirloom</strong> to add your first photo, or take one
            with the mobile app.
          </p>
        </div>
      )}

      {/* Three prints per row on a computer screen; two, then one, on
          narrower screens so the photos never get too small to see. */}
      <ul className="grid w-full gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry) => (
          <EntryItem key={entry.id} entry={entry} />
        ))}
      </ul>
    </section>
    </>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function EntryItem({ entry }: { entry: EntryWithPhoto }) {
  const recordingUrls = entry.recordings.flatMap((r) => (r.audioUrl ? [r.audioUrl] : []));
  return (
    // Each entry looks like a print in an album, with its caption below.
    <li className="print flex flex-col gap-2">
      <div className="relative">
        {/* The photo opens the item's own page. */}
        <Link href={`/entries/${entry.id}`} className="block hover:opacity-90" aria-label="Open this heirloom">
          {entry.photoUrl ? (
            // Plain <img>: signed URLs are short-lived and per-user, so Next's
            // image optimizer would add config without any benefit yet.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={entry.photoUrl} alt={entry.title ?? entry.description} className="print-photo aspect-square object-cover" />
          ) : (
            <div className="print-photo aspect-square" />
          )}
        </Link>
        {/* Importance: just the number, bigger and bolder the more it matters. */}
        <ImportanceNumber importance={entry.importance} className="absolute left-2 top-2" />
        {/* Plays this photo's recordings right here, without opening it. */}
        <PlayAllButton sources={recordingUrls} small className="absolute right-2 bottom-2" />
      </div>
      <div className="flex flex-col gap-2 px-1">
        {entry.title && <h3 className="font-serif text-xl font-semibold leading-snug">{entry.title}</h3>}
        <SeeMoreText text={entry.description} className="font-serif text-lg leading-snug" />
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-muted">{new Date(entry.created_at).toLocaleDateString()}</p>
          <Link href={`/entries/${entry.id}`} className="link text-sm">
            Open
          </Link>
        </div>
      </div>
    </li>
  );
}
