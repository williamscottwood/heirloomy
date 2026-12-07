import { Flourish, PocketWatch, VintageCamera } from "./heirlooms";

export const SITE_NAME = "Heirloom Voices";
export const TAGLINE = "The stories behind the things we keep, told in the voices of the people who kept them.";

/** The page heading used across the site: title between two heirlooms. */
export function AlbumHeader({ title = SITE_NAME, subtitle }: { title?: string; subtitle?: string }) {
  return (
    <header className="flex flex-col items-center gap-2 text-center">
      <div className="flex items-center gap-4 text-accent">
        <PocketWatch className="w-12 h-12 shrink-0" />
        <h1 className="font-serif text-4xl font-semibold text-ink">{title}</h1>
        <VintageCamera className="w-12 h-12 shrink-0" />
      </div>
      <Flourish className="w-56 text-accent" />
      {subtitle && <p className="font-serif text-lg text-muted max-w-2xl">{subtitle}</p>}
    </header>
  );
}

/** A short paragraph on why these recordings matter. */
export function HeirloomStory() {
  return (
    // Left-aligned: long centred text is harder to read.
    <section className="max-w-2xl font-serif text-lg leading-relaxed text-ink">
      <p>
        Some of the most precious things a family owns are also the simplest: a chipped teacup,
        a pocket watch that stopped keeping time years ago, a flag folded with care. What makes
        them priceless is the story behind them, and too often that story lives only in one
        person&rsquo;s memory. Here, the people who knew those stories can tell them in their own
        words and their own voices, right beside a photo of the thing itself. Imagine a
        grandchild, years from now, holding a great-grandmother&rsquo;s brooch and hearing her
        laugh as she explains where it came from, who wore it, and why it mattered. That is a
        legacy worth keeping.
      </p>
    </section>
  );
}
