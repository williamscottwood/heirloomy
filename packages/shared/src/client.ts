import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type AppSupabaseClient = SupabaseClient;
export type { Session, User } from "@supabase/supabase-js";
export { FunctionsHttpError } from "@supabase/supabase-js";

/**
 * Build a Supabase client. Each app passes its own env values and,
 * on mobile, an auth storage adapter (AsyncStorage / SecureStore).
 * Use the publishable (anon) key only. Never put a service-role key in client code.
 */
export function createSupabase(
  url: string,
  publishableKey: string,
  options?: Parameters<typeof createClient>[2],
): AppSupabaseClient {
  if (!url || !publishableKey) {
    throw new Error("Missing Supabase URL or publishable key. Check your .env file.");
  }
  return createClient(url, publishableKey, options);
}
