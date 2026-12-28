import { describeWish, wishAudience, type EntryInvite, type Wish } from "@app/shared";

/**
 * The wish on an heirloom's page, framed; nothing when there is none.
 * The owner also sees who else can see it; other people only ever get
 * wishes the owner shared with them.
 */
export function WishBox({ wish, ownerView = true, invite = null }: { wish: Wish | null; ownerView?: boolean; invite?: EntryInvite | null }) {
  if (!wish) {
    return null;
  }
  return (
    <section
      aria-label={ownerView ? "Your wish for it" : "Their wish for it"}
      className="card card-coral flex flex-col gap-1 p-4"
    >
      <p className="font-bold text-coral">Wish</p>
      <p className="text-xl">{describeWish(wish)}</p>
      {wish.note && <p className="italic text-muted whitespace-pre-line">{wish.note}</p>}
      {ownerView && (
        <p className="pt-1 text-sm text-muted">
          {wishAudience(wish, invite)}
        </p>
      )}
    </section>
  );
}
