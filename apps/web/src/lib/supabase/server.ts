import type { AppSupabaseClient } from "@app/shared";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import { supabaseEnv } from "./env";

/**
 * Supabase client for Server Components and Server Actions, reading the
 * session from request cookies. Create a new one for every request; never
 * share it across requests.
 *
 * This lives in apps/web rather than packages/shared because the cookie
 * wiring depends on Next.js. Mobile uses createSupabase from @app/shared.
 */
export async function createClient(): Promise<AppSupabaseClient> {
  // supabase-js reads the clock (Date.now) to check token expiry. With Cache
  // Components that must happen at request time, not during prerendering;
  // io() suspends here while prerendering so callers stay behind <Suspense>.
  await io();
  const cookieStore = await cookies();
  const { url, publishableKey } = supabaseEnv();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components can't set cookies. That's fine: proxy.ts
          // refreshes the session and writes cookies on every request.
        }
      },
    },
  });
}
