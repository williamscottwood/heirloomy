// Next.js inlines NEXT_PUBLIC_* vars at build time, so they must be read with
// these exact static names. Values come from apps/web/.env.local.
export function supabaseEnv(): { url: string; publishableKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error("Missing Supabase URL or publishable key. Check apps/web/.env.local.");
  }
  return { url, publishableKey };
}
