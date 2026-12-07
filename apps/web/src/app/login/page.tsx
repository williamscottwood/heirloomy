import { Intro, SiteFooter, SiteHeader } from "../album-header";

import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center gap-14 px-6 py-12">
        <Intro />
        <section
          className="flex w-full max-w-6xl flex-col items-center gap-6 border-t border-line pt-10"
          aria-labelledby="sign-in"
        >
          <h2 id="sign-in" className="font-serif text-3xl font-semibold">
            Sign in to your album
          </h2>
          <div className="print w-full max-w-md">
            <LoginForm />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
