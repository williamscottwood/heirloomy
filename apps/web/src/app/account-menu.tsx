import Link from "next/link";

import { findCurrentUser, getCurrentUser } from "@/lib/auth";

import { signOut } from "./actions";
import { ActivityPing } from "./activity-ping";

/**
 * Links to the profile page and a Sign out button, for the top bar. On
 * phones only Profile fits; the profile page has its own Sign out button.
 * Signed-out visitors go to /login, except on invite pages (openToAll),
 * which must stay put so the invite isn't lost.
 * Reads the session, so render it inside <Suspense>.
 */
export async function AccountMenu({ openToAll = false }: { openToAll?: boolean }) {
  const user = openToAll ? await findCurrentUser() : await getCurrentUser();
  if (!user) {
    return null;
  }
  return (
    <>
      <ActivityPing userId={user.id} />
      <Link href="/profile" className="link py-2" aria-label="Your profile">
        Profile
      </Link>
      <form action={signOut} className="hidden sm:block">
        <button type="submit" className="btn btn-secondary whitespace-nowrap px-3 py-1 text-sm">
          Sign out
        </button>
      </form>
    </>
  );
}
