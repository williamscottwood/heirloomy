import { getHeirloomInvite } from "@app/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../../album-header";
import { PhotoFrame } from "../../heirlooms";

import { OpenHeirloomButton } from "./open-button";

/**
 * The link in a "Let them know" email: /heirloom/<token>. Signed out, it asks
 * the person to sign in or sign up (and comes back here). Accepting is always
 * their own tap; after that the link goes straight to the heirloom.
 */
export default function HeirloomInvitePage({ params }: PageProps<"/heirloom/[token]">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu openToAll />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-8">
        <PageTitle title="An heirloom, shared with you" />
        {/* params and the session cookie are request-time data, so they stream in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <div className="card flex w-full max-w-xl flex-col gap-4 p-6">
            <PhotoFrame className="h-16 w-16 text-accent" />
            <Invite params={params} />
          </div>
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Invite({ params }: { params: PageProps<"/heirloom/[token]">["params"] }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    return (
      <>
        <p className="text-lg leading-snug">
          Someone who knows you would like you to see a family heirloom, and the story behind it.
        </p>
        <p className="leading-snug">Sign in, or create a free account, to see it.</p>
        <Link href={`/login?next=${encodeURIComponent(`/heirloom/${token}`)}`} className="btn self-start">
          Sign in or create an account
        </Link>
      </>
    );
  }

  let invite: Awaited<ReturnType<typeof getHeirloomInvite>>;
  try {
    invite = await getHeirloomInvite(supabase, token);
  } catch (err) {
    return <p className="text-red-800">{err instanceof Error ? err.message : "Opening the link failed."}</p>;
  }

  if (!invite) {
    return (
      <>
        <p className="text-lg">
          This link isn&rsquo;t valid any more. Check it was copied in full, or ask for a new one.
        </p>
        <Link href="/" className="link self-start">
          Go to your own album
        </Link>
      </>
    );
  }
  if (invite.entryId) {
    redirect(`/entries/${invite.entryId}`);
  }
  if (invite.status === "valid") {
    return (
      <>
        <p className="text-lg leading-snug">
          <strong>{invite.ownerName}</strong> would like you to see one of their heirlooms and hear its story.
        </p>
        <OpenHeirloomButton token={token} />
      </>
    );
  }
  return (
    <p className="text-lg">
      This link has {invite.status === "expired" ? "expired" : "already been used"}. Ask {invite.ownerName} for a new
      one.
    </p>
  );
}
