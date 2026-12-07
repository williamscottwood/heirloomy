import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth";

import { signOut } from "./actions";

export default function Home() {
  return (
    <main className="flex flex-col items-center gap-6 p-8">
      <h1 className="text-xl font-semibold">Photo app</h1>
      {/* Reads the session cookie, so it streams in behind a boundary. */}
      <Suspense fallback={<p>Loading...</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  const user = await getCurrentUser();
  return (
    <div className="flex flex-col items-center gap-3">
      <p>Signed in as {user.email}</p>
      <form action={signOut}>
        <button type="submit" className="border rounded px-3 py-2">
          Sign out
        </button>
      </form>
    </div>
  );
}
