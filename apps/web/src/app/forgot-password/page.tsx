import Link from "next/link";
import { Suspense } from "react";

import { PageTitle, SiteFooter, SiteHeader } from "../album-header";
import { safeNext } from "../login/next";

import { ForgotForm } from "./forgot-form";

/** Asks for a reset link. ?next=/join/<token> is remembered for after the reset. */
export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-8">
        <PageTitle title="Forgot your password?" />
        <div className="card flex w-full max-w-xl flex-col gap-4 p-6">
          {/* The URL is request-time data; until it streams in, the plain form shows. */}
          <Suspense fallback={<ForgotForm />}>
            <FormWithNext searchParams={searchParams} />
          </Suspense>
          <Link href="/login" className="link self-start">
            Back to sign in
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function FormWithNext({ searchParams }: { searchParams: PageProps<"/forgot-password">["searchParams"] }) {
  return <ForgotForm next={safeNext((await searchParams).next)} />;
}
