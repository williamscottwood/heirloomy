import { countEntries, isPlatformAdmin } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

import { AccountMenu } from "../account-menu";
import { signOut } from "../actions";
import { PageTitle, SiteFooter, SiteHeader } from "../album-header";

import { ChangePassword } from "./change-password";

/** Your profile: account facts, sharing, Sign out and, for administrators only, the admin link. */
export default function ProfilePage() {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="flex flex-1 flex-col items-center gap-6 px-6 py-6">
        <div className="w-full max-w-2xl">
          <Link href="/" className="link">
            ← Back to your heirlooms
          </Link>
        </div>
        <PageTitle title="Your profile" />
        <Suspense fallback={<p className="text-muted">Loading...</p>}>
          <Profile />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Profile() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const [{ data: account }, total, admin] = await Promise.all([
    supabase.auth.getUser(),
    countEntries(supabase, user.id).catch(() => null),
    // Only decides whether to show the link; the admin pages check for themselves.
    isPlatformAdmin(supabase),
  ]);
  const facts = [
    { label: "Email", value: user.email },
    {
      label: "Member since",
      value: account.user
        ? new Date(account.user.created_at).toLocaleDateString("en-US", { dateStyle: "long" })
        : null,
    },
    { label: "Heirlooms saved", value: total === null ? null : total.toLocaleString("en-US") },
  ].filter((fact) => fact.value);

  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <dl className="card grid gap-4 p-6 sm:grid-cols-2">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-sm text-muted">{fact.label}</dt>
            <dd className="font-bold wrap-anywhere">{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-3">
        {admin && (
          <Link href="/admin" className="btn">
            Admin
          </Link>
        )}
        <Link href="/family" className="btn btn-secondary">
          Share with family
        </Link>
        <form action={signOut}>
          <button type="submit" className="btn btn-secondary">
            Sign out
          </button>
        </form>
      </div>
      <ChangePassword />
    </div>
  );
}
