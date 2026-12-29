import { ownerRecordings, type EntryWithPhoto } from "@app/shared";
import Link from "next/link";

import { ImportanceNumber } from "./importance-number";
import { PlayAllButton } from "./play-all-button";
import { SeeMoreText } from "./see-more";
import { WishBadge } from "./wish-badge";

/**
 * One heirloom in an album grid (your own, or a family album shared with
 * you): the photo on a card with its number and play button, the title and
 * story below. The photo and Open go to its page.
 */
export function AlbumEntry({ entry }: { entry: EntryWithPhoto }) {
  // The owner's own telling; relatives' memories are on the item's page.
  const recordingUrls = ownerRecordings(entry).flatMap((r) => (r.audioUrl ? [r.audioUrl] : []));
  return (
    // Each entry is a card: the photo, with its title and story below.
    <li className="card flex flex-col gap-2">
      <div className="relative">
        {/* The photo opens the item's own page. */}
        <Link href={`/entries/${entry.id}`} className="block hover:opacity-90" aria-label="Open this heirloom">
          {entry.photoUrl ? (
            // Plain <img>: signed URLs are short-lived and per-user, so Next's
            // image optimizer would add config without any benefit yet.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={entry.photoUrl} alt={entry.title ?? entry.description} className="card-photo aspect-square object-cover" />
          ) : (
            <div className="card-photo aspect-square" />
          )}
        </Link>
        {/* Importance: just the number, bigger and bolder the more it matters. */}
        <ImportanceNumber importance={entry.importance} className="absolute left-2 top-2" />
        {/* A gift box when it has a wish; opens the wish without leaving the album. */}
        <WishBadge wish={entry.wish} title={entry.title} className="absolute right-2 top-2" />
        {/* Plays this photo's recordings right here, without opening it. */}
        <PlayAllButton sources={recordingUrls} small className="absolute right-2 bottom-2" />
      </div>
      <div className="flex flex-col gap-2 px-1">
        {entry.title && <h3 className="font-display text-xl font-bold leading-snug">{entry.title}</h3>}
        <SeeMoreText text={entry.description} className="text-lg leading-snug" />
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
