// Deletes the caller's account and everything in it, for good. POST JSON with
// the user's session: { password }. Returns { deleted: true } or { error }
// with a message that is safe to show.
//
// Only ever deletes the account the session belongs to. Files go first: if a
// step fails, the account is still there and the person can try again.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

import { corsHeaders, json, publishableKey, secretKey } from "../_shared/http.ts";

/** Far more than anyone has (500 files a round); stops a loop that gets nowhere. */
const MAX_ROUNDS = 200;

type FileRow = { bucket: string; path: string };

/** Removes the person's photos and recordings, in batches, until none are left. */
async function deleteFiles(admin: SupabaseClient, userId: string): Promise<void> {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { data, error } = await admin.rpc("account_files", { for_user: userId });
    if (error) throw new Error(`Listing files failed: ${error.message}`);
    const files = (data ?? []) as FileRow[];
    if (files.length === 0) return;

    for (const bucket of new Set(files.map((file) => file.bucket))) {
      const paths = files.filter((file) => file.bucket === bucket).map((file) => file.path);
      const { data: removed, error: removeError } = await admin.storage.from(bucket).remove(paths);
      if (removeError) throw new Error(`Removing files failed: ${removeError.message}`);
      if (!removed?.length) throw new Error(`Removing files did nothing in ${bucket}`);
    }
  }
  throw new Error("Too many files to remove in one go");
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  const reply = (body: Record<string, unknown>, status = 200) => json(body, status, cors);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") {
    return reply({ error: "Method not allowed" }, 405);
  }

  // Whose account? Only ever from the verified session, never from the request.
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return reply({ error: "Sign in first." }, 401);
  }
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const asPublic = createClient(url, publishableKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: claimData, error: claimError } = await asPublic.auth.getClaims(token);
  const userId = claimData?.claims?.sub;
  if (claimError || !userId) {
    return reply({ error: "Your session has expired. Sign in again." }, 401);
  }

  const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  if (!password) {
    return reply({ error: "Type your password first." }, 400);
  }

  try {
    const admin = createClient(url, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: account, error: accountError } = await admin.auth.admin.getUserById(userId);
    if (accountError || !account.user?.email) {
      throw new Error(`Loading the account failed: ${accountError?.message ?? "no email address"}`);
    }

    // The password proves it's them, not someone holding their unlocked phone.
    const { data: signedIn, error: passwordError } = await asPublic.auth.signInWithPassword({
      email: account.user.email,
      password,
    });
    if (passwordError?.code === "invalid_credentials") {
      return reply({ error: "That password isn't right. Nothing has been deleted." }, 400);
    }
    if (passwordError?.code === "over_request_rate_limit") {
      return reply({ error: "Too many tries. Wait a few minutes, then try again. Nothing has been deleted." }, 429);
    }
    if (passwordError || signedIn.user?.id !== userId) {
      throw new Error(`Checking the password failed: ${passwordError?.message ?? "a different account"}`);
    }

    await deleteFiles(admin, userId);
    const { error: tracesError } = await admin.rpc("clear_account_traces", { for_user: userId });
    if (tracesError) throw new Error(`Clearing invitations failed: ${tracesError.message}`);
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) throw new Error(`Deleting the sign-in failed: ${deleteError.message}`);

    // Anything uploaded from another device in the last few seconds.
    await deleteFiles(admin, userId).catch((err) => {
      console.error("delete-account left files behind", { userId, error: String(err) });
    });
    return reply({ deleted: true });
  } catch (err) {
    console.error("delete-account failed", { userId, error: String(err) });
    return reply({ error: "Your account couldn't be deleted completely. Try again in a few minutes." }, 502);
  }
});
