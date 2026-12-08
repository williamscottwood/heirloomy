import { parseChallengeSlot } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";

import { AccountMenu } from "../../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../../album-header";

import { NewEntryForm } from "./new-entry-form";

/** ?pick=2 puts the new heirloom in that Three for Free slot after Save. */
export default function NewEntryPage({ searchParams }: PageProps<"/entries/new">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-6">
        <PageTitle title="Add an heirloom" />
        {/* The session cookie and the URL are request-time data, so this streams in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <SignedInForm searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function SignedInForm({ searchParams }: { searchParams: PageProps<"/entries/new">["searchParams"] }) {
  // Redirects to /login when signed out.
  const user = await getCurrentUser();
  const pickSlot = parseChallengeSlot((await searchParams).pick);
  return (
    <>
      <div className="-order-1 w-full max-w-2xl">
        <Link href={pickSlot ? "/three-for-free" : "/"} className="link">
          {pickSlot ? "← Back to Three for Free" : "← Back to your heirlooms"}
        </Link>
      </div>
      {pickSlot && (
        <p className="w-full max-w-2xl text-muted">
          After Save, this becomes treasure {pickSlot} of your Three for Free.
        </p>
      )}
      <NewEntryForm userId={user.id} pickSlot={pickSlot} />
    </>
  );
}
