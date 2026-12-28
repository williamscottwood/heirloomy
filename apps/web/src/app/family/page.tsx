import {
  isInviteExpired,
  lastOwnerName,
  listAlbumMembers,
  listOpenInvites,
  memberLabel,
  type AlbumInvite,
  type AlbumMember,
} from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../album-header";

import { cancelAlbumInvite, removeFamilyMember } from "./actions";
import { ConfirmSubmit } from "./confirm-button";
import { InviteMaker } from "./invite-maker";
import { EmailInvite } from "./email-invite";
import { OpenInviteLink } from "./open-invite-link";

/**
 * Share with family: /family. Make invite links, see who can view the album
 * (and remove them), and cancel invites not used yet. View-only sharing:
 * relatives can look and listen, never change anything.
 */
export default function FamilyPage() {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-6">
        <div className="w-full max-w-2xl">
          <Link href="/" className="link">
            ← Back to your heirlooms
          </Link>
        </div>
        <PageTitle title="Share with family" />
        <p className="max-w-2xl text-center text-lg leading-snug">
          Invite relatives to look at your heirlooms and listen to your stories. They can&rsquo;t change
          anything. Wishes stay private unless you choose &ldquo;Let family see this wish&rdquo;.
        </p>
        {/* The session cookie is request-time data, so this streams in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <Family />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Family() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  let members: AlbumMember[] = [];
  let invites: AlbumInvite[] = [];
  let error: string | null = null;
  const savedNamePromise = lastOwnerName(supabase, user.id).catch(() => null);
  try {
    [members, invites] = await Promise.all([
      listAlbumMembers(supabase, user.id),
      listOpenInvites(supabase, user.id),
    ]);
  } catch (err) {
    error = err instanceof Error ? err.message : "Couldn't load your family.";
  }
  const savedOwnerName = await savedNamePromise;

  return (
    <div className="flex w-full max-w-2xl flex-col gap-8">
      <InviteMaker savedOwnerName={savedOwnerName} />
      {error && <p className="text-red-800">{error}</p>}

      <section className="flex flex-col gap-3" aria-labelledby="can-view">
        <h2 id="can-view" className="font-display text-2xl font-bold">
          Who can see your album
        </h2>
        {members.length === 0 ? (
          <p className="text-muted">No one yet. Invite someone, and they&rsquo;ll appear here once they open the link.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {members.map((member) => (
              <li key={member.memberId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-semibold">{memberLabel(member)}</p>
                  <p className="text-sm text-muted">
                    {member.memberName && member.memberEmail ? `${member.memberEmail} · ` : ""}
                    since {new Date(member.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <form action={removeFamilyMember.bind(null, member.memberId)}>
                  <ConfirmSubmit
                    label="Remove"
                    question={`Stop ${memberLabel(member)} from seeing your album? You can invite them again later.`}
                  />
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {invites.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="open-invites">
          <h2 id="open-invites" className="font-display text-2xl font-bold">
            Invites not used yet
          </h2>
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {invites.map((invite) => {
              const expired = isInviteExpired(invite);
              return (
                <li key={invite.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{invite.inviteeName ?? "Invite link"}</p>
                      <p className="text-sm text-muted">
                        Made {new Date(invite.createdAt).toLocaleDateString()} ·{" "}
                        {expired ? "expired" : `works until ${new Date(invite.expiresAt).toLocaleDateString()}`}
                      </p>
                    </div>
                    <form action={cancelAlbumInvite.bind(null, invite.id)}>
                      <ConfirmSubmit
                        label={expired ? "Remove" : "Cancel"}
                        question={expired ? "Remove this expired invite?" : "Cancel this invite? The link will stop working."}
                      />
                    </form>
                  </div>
                  {!expired && (
                    <>
                      <OpenInviteLink token={invite.token} ownerName={invite.ownerName} />
                      <EmailInvite inviteId={invite.id} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
