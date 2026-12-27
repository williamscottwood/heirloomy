import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { AccountMenu } from "../account-menu";
import { SiteHeader } from "../album-header";

/** The frame of every admin page. The content streams in after the admin check. */
export function AdminPage({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </SiteHeader>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-6">
        <Suspense fallback={<p className="text-muted">Loading...</p>}>{children}</Suspense>
      </main>
    </>
  );
}

const TABS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/users", label: "Users" },
] as const;

/** Title and the Dashboard / Users links. Render only after requireAdmin(). */
export function AdminHeading({ title, tab }: { title: string; tab: (typeof TABS)[number]["href"] }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="min-w-0 max-w-full font-display text-2xl font-bold wrap-anywhere sm:text-3xl">{title}</h1>
      <nav aria-label="Admin" className="flex gap-2">
        {TABS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.href === tab ? "page" : undefined}
            className={`btn px-4 py-1.5 ${item.href === tab ? "" : "btn-secondary"}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** One headline figure; the whole tile is a link when there is more to see. */
export function StatTile({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const content = (
    <>
      <span className="text-sm text-muted">{label}</span>
      <span className="font-display text-2xl font-bold">{value}</span>
      {note && <span className="text-sm leading-snug text-muted">{note}</span>}
    </>
  );
  const className = "card flex h-full flex-col gap-1";
  return href ? (
    <Link href={href} className={`${className} hover:border-accent focus-visible:outline-3 focus-visible:outline-accent`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

export function TileGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

export function formatDate(value: string | null): string {
  if (!value) return "Never";
  return new Date(value).toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
