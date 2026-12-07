import { getCurrentUser } from "@/lib/auth";

import { signOut } from "./actions";

/**
 * The signed-in user's email and a Sign out button, for the top bar.
 * Reads the session, so render it inside <Suspense>.
 */
export async function AccountMenu() {
  const user = await getCurrentUser();
  return (
    <>
      <span className="hidden sm:inline">{user.email}</span>
      <form action={signOut}>
        <button type="submit" className="btn btn-secondary whitespace-nowrap px-3 py-1 text-sm">
          Sign out
        </button>
      </form>
    </>
  );
}
