import { Flourish, PocketWatch, VintageCamera } from "./heirlooms";

/** The page heading used across the site: title between two heirlooms. */
export function AlbumHeader({ title = "Family Album", subtitle }: { title?: string; subtitle?: string }) {
  return (
    <header className="flex flex-col items-center gap-2 text-center">
      <div className="flex items-center gap-4 text-accent">
        <PocketWatch className="w-12 h-12 shrink-0" />
        <h1 className="font-serif text-4xl font-semibold text-ink">{title}</h1>
        <VintageCamera className="w-12 h-12 shrink-0" />
      </div>
      <Flourish className="w-56 text-accent" />
      {subtitle && <p className="font-serif text-lg text-muted">{subtitle}</p>}
    </header>
  );
}
