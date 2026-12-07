import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";

import { AccountMenu } from "../../account-menu";
import { PageTitle, SiteFooter, SiteHeader } from "../../album-header";

import { NewEntryForm } from "./new-entry-form";

export default function NewEntryPage() {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-8 px-6 py-12">
        <div className="w-full max-w-2xl">
          <Link href="/" className="link">
            ← Back to your heirlooms
          </Link>
        </div>
        <PageTitle title="Add an heirloom" />
        {/* The session cookie is request-time data, so this streams in. */}
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <SignedInForm />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function SignedInForm() {
  // Redirects to /login when signed out.
  const user = await getCurrentUser();
  return <NewEntryForm userId={user.id} />;
}
