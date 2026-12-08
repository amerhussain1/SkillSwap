// Server Supabase client for Server Components, Server Actions and the
// (admin) layout. Reads the session from cookies, so every call carries
// the signed-in admin's JWT and the database enforces the admin checks
// inside the security-definer admin_* RPCs.
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSupabasePublicConfig } from "./env";

export async function getServerSupabase(): Promise<SupabaseClient> {
  const { url, anonKey } = getSupabasePublicConfig();
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component: setting cookies is not allowed
          // there. The middleware refreshes the session cookies instead.
        }
      },
    },
  });
}

/**
 * Verify the current request belongs to a signed-in admin, server-side.
 * Uses the am_i_admin() RPC (security definer, checks the admin_users
 * table). Redirects to /login otherwise. Call this at the top of every
 * admin page/layout before any data is fetched.
 */
export async function requireAdmin(): Promise<{
  supabase: SupabaseClient;
  userId: string;
}> {
  const supabase = await getServerSupabase();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    redirect("/login?error=session");
  }
  const { data: isAdmin, error: adminError } = await supabase.rpc(
    "am_i_admin",
  );
  if (adminError || !isAdmin) {
    redirect("/login?error=not-admin");
  }
  return { supabase, userId: user.id };
}
