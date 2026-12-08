// Browser Supabase client for the admin dashboard.
//
// Uses @supabase/ssr's browser client so the session is stored in cookies
// (not localStorage). That is what lets the Next.js middleware and the
// server components read the same session and verify admin status on the
// server with the am_i_admin() RPC.
//
// Only the public anon key is used. Never import a service-role key here.
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./env";

let browserClient: SupabaseClient | null = null;

export function getBrowserSupabase(): SupabaseClient {
  if (browserClient) return browserClient;
  const { url, anonKey } = getSupabasePublicConfig();
  browserClient = createBrowserClient(url, anonKey);
  return browserClient;
}
