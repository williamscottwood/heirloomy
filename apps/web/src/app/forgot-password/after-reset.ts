import { cookies } from "next/headers";

import { safeNext } from "../login/next";

// Remembers the invitation someone was opening when they asked for a reset
// link, in this browser only, for as long as the link works.
const COOKIE = "after-reset";

export async function rememberNext(next: string | null): Promise<void> {
  const store = await cookies();
  if (next) {
    store.set(COOKIE, next, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 3600 });
  } else {
    store.delete(COOKIE);
  }
}

export async function takeNext(): Promise<string | null> {
  const store = await cookies();
  const next = safeNext(store.get(COOKIE)?.value);
  store.delete(COOKIE);
  return next;
}
