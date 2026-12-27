import Link from "next/link";
import type { ReactNode } from "react";

import { CameoBrooch, HeirloomTile, PhotoFrame, PocketWatch, Quilt } from "./heirlooms";

export const SITE_NAME = "Heirloomy";
export const TAGLINE = "The stories behind the things we keep, told in the voices of the people who kept them.";

/** Slim bar across the top of every page: the name on the left, actions on the right. */
export function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="w-full border-b border-line bg-surface/95 backdrop-blur sticky top-0 z-10">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <Link href="/" className="flex items-center gap-3" aria-label={`${SITE_NAME} home`}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-surface">
            <PocketWatch className="h-7 w-7" />
          </span>
          <span className="font-display text-2xl font-bold text-ink">{SITE_NAME}</span>
        </Link>
        {children && <div className="flex items-center gap-4 text-sm text-muted">{children}</div>}
      </div>
    </header>
  );
}

/** The heading for an inner page, e.g. "Edit entry". */
export function PageTitle({ title }: { title: string }) {
  return <h1 className="text-center font-display text-3xl font-bold">{title}</h1>;
}

const PROMISES = [
  { Drawing: PhotoFrame, tone: "teal", text: "Photograph a keepsake and tell its story, by voice or in writing." },
  { Drawing: CameoBrooch, tone: "coral", text: "Hear loved ones explain where it came from, in their own words." },
  { Drawing: Quilt, tone: "sun", text: "Note who each treasure should pass to, so those wishes are clear." },
] as const;

/**
 * The introduction: on wide screens, the title and story on the left and a
 * box describing the app on the right; stacked on narrower screens.
 * `children` (e.g. the sign-in form) go under the story paragraph.
 */
export function Intro({ children }: { children?: ReactNode }) {
  return (
    <section className="grid w-full max-w-6xl gap-6 lg:grid-cols-5 lg:items-start">
      <div className="flex flex-col gap-3 lg:col-span-3">
        <p className="font-bold text-coral">Family heirlooms, remembered</p>
        <h1 className="font-display text-5xl font-bold leading-tight">{SITE_NAME}</h1>
        <p className="text-xl leading-snug text-muted">{TAGLINE}</p>
        <p className="leading-relaxed">
          Some of the most precious things a family owns are also the simplest: a chipped teacup,
          a pocket watch that stopped keeping time years ago, a flag folded with care. What makes
          them priceless is the story behind them, and too often that story lives only in one
          person&rsquo;s memory. Here, the people who knew those stories can tell them in their own
          words and their own voices, right beside a photo of the thing itself. Imagine a
          grandchild, years from now, holding a great-grandmother&rsquo;s brooch and hearing her
          laugh as she explains where it came from, who wore it, and why it mattered. That is a
          legacy worth keeping.
        </p>
        {children}
      </div>

      <aside className="card card-teal flex flex-col gap-3 p-6 lg:col-span-2">
        <h2 className="font-display text-2xl font-bold leading-snug">
          Keep their stories. Honor their wishes.
        </h2>
        <p className="leading-relaxed">
          Heirloomy preserves your family&rsquo;s most important memories, the photos, the stories
          and the voices, so every generation can see and hear them. And because a keepsake&rsquo;s
          future matters as much as its past, it helps make sure the wishes for each special piece
          are known and honored, so the right treasures find their way to the right hands.
        </p>
        <ul className="flex flex-col gap-4 border-t border-surface/30 pt-5">
          {PROMISES.map(({ Drawing, tone, text }) => (
            <li key={text} className="flex items-center gap-4">
              <HeirloomTile Drawing={Drawing} tone={tone} />
              <span className="leading-snug">{text}</span>
            </li>
          ))}
        </ul>
      </aside>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto w-full border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-6 py-6 text-sm text-muted">
        {/* No year: reading the date here would break prerendering (Cache Components). */}
        <p>&copy; {SITE_NAME}</p>
        <p>Your photos and recordings are private to your account.</p>
      </div>
    </footer>
  );
}
