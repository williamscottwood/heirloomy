import { Intro, SiteFooter, SiteHeader } from "../album-header";

import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center px-6 py-12">
        <Intro>
          <LoginForm />
        </Intro>
      </main>
      <SiteFooter />
    </>
  );
}
