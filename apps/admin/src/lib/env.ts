// Public Supabase configuration for the admin dashboard.
// Only NEXT_PUBLIC_ values are ever read here. There is no service-role
// key anywhere in this app, by design.

export function getSupabasePublicConfig(): {
  url: string;
  anonKey: string;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url || !anonKey) {
    throw new Error(
      "SkillSwap admin is not configured: set NEXT_PUBLIC_SUPABASE_URL and " +
        "NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/admin/.env.local (see .env.example).",
    );
  }
  return { url, anonKey };
}
