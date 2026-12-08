import { albumTitle, getInvite } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";

import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../../album-header";
import { PhotoFrame } from "../../heirlooms";

import { AcceptInviteButton } from "./accept-button";

/**
 * An invite link: /join/<token>. Signed out, it asks the relative to sign in
 * or create a free account (and comes back here). Signed in, it says whose
 * album it is; accepting is always the relative's own tap.
 */
export default function JoinPage({ params }: PageProps<"/join/[token]">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-8">
        <PageTitle title="A family album, shared with you" />
        {/* params and the session cookie are request-time data, so they stream in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <Invite params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Invite({ params }: { params: PageProps<"/join/[token]">["params"] }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims) {
    return (
      <Card>
        <p className="text-lg leading-snug">
          Someone in your family has shared their Heirloomy album with you: photos of the things they
          treasure, and the stories behind them, in their own voice.
        </p>
        <p className="leading-snug">Sign in, or create a free account, to see it.</p>
        <Link href={`/login?next=${encodeURIComponent(`/join/${token}`)}`} className="btn self-start">
          Sign in or create an account
        </Link>
      </Card>
    );
  }

  let invite: Awaited<ReturnType<typeof getInvite>> = null;
  let error: string | null = null;
  try {
    invite = await getInvite(supabase, token);
  } catch (err) {
    error = err instanceof Error ? err.message : "Opening the invite failed.";
  }

  if (error) {
    return (
      <Card>
        <p className="text-red-800">{error}</p>
      </Card>
    );
  }
  if (!invite) {
    return (
      <Card>
        <p className="text-lg">This invite link isn&rsquo;t valid. Check it was copied in full, or ask for a new one.</p>
        <Link href="/" className="link self-start">
          Go to your own album
        </Link>
      </Card>
    );
  }

  const title = albumTitle(invite.ownerName);
  switch (invite.status) {
    case "valid":
    case "member":
      return (
        <Card>
          <p className="text-lg leading-snug">
            <strong>{invite.ownerName}</strong> has shared their album with you. You can look at their
            heirlooms and listen to their stories. Only they can change anything.
          </p>
          <AcceptInviteButton token={token} label={`Open ${title}`} />
        </Card>
      );
    case "own":
      return (
        <Card>
          <p className="text-lg">
            This is an invite to your own album. Send the link to a relative so they can see it.
          </p>
          <Link href="/family" className="link self-start">
            Back to Share with family
          </Link>
        </Card>
      );
    case "used":
      return (
        <Card>
          <p className="text-lg">
            This invite link has already been used. Ask {invite.ownerName} for a new one.
          </p>
        </Card>
      );
    case "expired":
      return (
        <Card>
          <p className="text-lg">This invite link has expired. Ask {invite.ownerName} for a new one.</p>
        </Card>
      );
  }
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="print flex w-full max-w-xl flex-col gap-4 border-t-4 border-t-accent p-6">
      <PhotoFrame className="h-16 w-16 text-accent" />
      {children}
    </div>
  );
}
