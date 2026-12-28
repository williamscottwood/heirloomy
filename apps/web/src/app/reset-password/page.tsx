import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageTitle, SiteFooter, SiteHeader } from "../album-header";

import { ResetForm } from "./reset-form";

// The address holds the emailed link's token: keep it out of search engines
// and out of what other sites are told.
export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false } };

/**
 * Where the reset email leads: /reset-password?token_hash=... Opening it
 * changes nothing (mail programs open links by themselves); Save uses it.
 */
export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-8">
        <PageTitle title="Choose a new password" />
        <div className="card flex w-full max-w-xl flex-col gap-4 p-6">
          <Suspense fallback={<p className="text-muted">Loading...</p>}>
            <Reset searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function Reset({ searchParams }: { searchParams: PageProps<"/reset-password">["searchParams"] }) {
  const { token_hash: token } = await searchParams;
  if (typeof token !== "string" || !token) {
    return (
      <>
        <p className="text-lg">This link isn&rsquo;t complete. Open it from the email again, or ask for a new one.</p>
        <Link href="/forgot-password" className="btn self-start">
          Get a new link
        </Link>
      </>
    );
  }
  return <ResetForm token={token} />;
}
