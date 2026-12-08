import { describeWish, type Wish } from "@app/shared";

/** The wish on an heirloom's page, framed; nothing when there is none. */
export function WishBox({ wish }: { wish: Wish | null }) {
  if (!wish) {
    return null;
  }
  return (
    <section aria-label="Your wish for it" className="print flex flex-col gap-1 border-l-4 border-l-accent p-4">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Wish</p>
      <p className="font-serif text-xl">{describeWish(wish)}</p>
      {wish.note && <p className="font-serif italic text-muted whitespace-pre-line">{wish.note}</p>}
    </section>
  );
}
