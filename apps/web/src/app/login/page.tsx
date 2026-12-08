import { Suspense } from "react";

import { Intro, SiteFooter, SiteHeader } from "../album-header";

import { LoginForm } from "./login-form";
import { safeNext } from "./next";

/** Sign in or sign up. ?next=/join/<token> returns to an invite afterwards. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center px-6 py-8">
        <Intro>
          {/* The URL is request-time data; until it streams in, the plain form shows. */}
          <Suspense fallback={<LoginForm />}>
            <LoginWithNext searchParams={searchParams} />
          </Suspense>
        </Intro>
      </main>
      <SiteFooter />
    </>
  );
}

async function LoginWithNext({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const next = safeNext((await searchParams).next);
  return <LoginForm next={next} />;
}
