import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@skillswap/shared';

export type AppRoute = 'loading' | 'no-config' | 'auth' | 'onboarding' | 'main';

/**
 * Pure routing decision for the root navigator. Kept free of React so it is
 * unit-testable.
 *
 * - No Supabase config at all -> setup screen (never crash).
 * - No session -> auth stack.
 * - Session but no profile row, or profile not onboarded -> onboarding.
 * - Otherwise -> main tabs.
 */
export function decideRoute(
  session: Session | null,
  profile: Profile | null,
  profileError: boolean,
  configPresent: boolean,
): AppRoute {
  if (!configPresent) return 'no-config';
  if (!session) return 'auth';
  if (profileError || !profile) return 'onboarding';
  return profile.onboarded ? 'main' : 'onboarding';
}
