"use client";

import type { AppSupabaseClient } from "@app/shared";
import { createBrowserClient } from "@supabase/ssr";

import { supabaseEnv } from "./env";

let client: AppSupabaseClient | null = null;

/**
 * Supabase client for Client Components, using the same session cookies as
 * the server client. Used where the browser must talk to Supabase directly:
 * sending a recording to the transcribe function and uploading audio to the
 * private bucket (RLS still limits it to the user's own folder). One shared
 * instance per browser tab.
 */
export function createClient(): AppSupabaseClient {
  if (!client) {
    const { url, publishableKey } = supabaseEnv();
    client = createBrowserClient(url, publishableKey);
  }
  return client;
}
