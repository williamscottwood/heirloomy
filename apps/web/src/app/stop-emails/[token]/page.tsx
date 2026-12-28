import { Suspense } from "react";

import { PageTitle, SiteFooter, SiteHeader } from "../../album-header";

import { StopButton } from "./stop-button";

/**
 * "Don't email me again" in every invitation: /stop-emails/<token>. Works
 * signed out. A button, because mail programs open links by themselves.
 */
export default function StopEmailsPage({ params }: PageProps<"/stop-emails/[token]">) {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center gap-4 px-6 py-8">
        <PageTitle title="Stop emails from Heirloomy" />
        <div className="card flex w-full max-w-xl flex-col gap-4 p-6">
          <Suspense fallback={<p className="text-muted">Loading...</p>}>
            <Stop params={params} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function Stop({ params }: { params: PageProps<"/stop-emails/[token]">["params"] }) {
  return <StopButton token={(await params).token} />;
}
