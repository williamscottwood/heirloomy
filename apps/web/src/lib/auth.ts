import { redirect } from "next/navigation";

import { createClient } from "./supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
};

/**
 * Returns the signed-in user, or null. Uses getClaims(), which
 * verifies the token, rather than getSession(), which trusts the cookie.
 * Reads cookies, so call it from a component inside a <Suspense> boundary.
 */
export async function findCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) {
    return null;
  }
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };
}

/** The signed-in user; anyone else is sent to /login. */
export async function getCurrentUser(): Promise<CurrentUser> {
  return (await findCurrentUser()) ?? redirect("/login");
}
