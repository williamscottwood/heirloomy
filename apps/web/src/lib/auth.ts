import { redirect } from "next/navigation";

import { createClient } from "./supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
};

/**
 * Returns the signed-in user, or redirects to /login. Uses getClaims(), which
 * verifies the token, rather than getSession(), which trusts the cookie.
 * Reads cookies, so call it from a component inside a <Suspense> boundary.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) {
    redirect("/login");
  }
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };
}
