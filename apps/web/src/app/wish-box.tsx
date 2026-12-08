import { describeWish, type Wish } from "@app/shared";

/**
 * The wish on an heirloom's page, framed; nothing when there is none.
 * The owner also sees whether family can see it; family members only ever
 * get wishes the owner shared.
 */
export function WishBox({ wish, ownerView = true }: { wish: Wish | null; ownerView?: boolean }) {
  if (!wish) {
    return null;
  }
  return (
    <section
      aria-label={ownerView ? "Your wish for it" : "Their wish for it"}
      className="print flex flex-col gap-1 border-l-4 border-l-accent p-4"
    >
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Wish</p>
      <p className="font-serif text-xl">{describeWish(wish)}</p>
      {wish.note && <p className="font-serif italic text-muted whitespace-pre-line">{wish.note}</p>}
      {ownerView && (
        <p className="pt-1 text-sm text-muted">
          {wish.family_can_see ? "Family you share with can see this wish." : "Only you can see this wish."}
        </p>
      )}
    </section>
  );
}
