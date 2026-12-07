"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // "local" signs out this browser only; the default ("global") would also
  // sign the user out on their phone.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
