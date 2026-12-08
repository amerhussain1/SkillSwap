// Simple in-function per-user rate limit for recommend-matches.
//
// Policy: max 10 calls per user per rolling 60-second window. The counter
// is a module-level in-memory Map, so it is shared by requests handled by
// the same Edge Function isolate only.
//
// LIMITS (by design — do not mistake this for durable quota enforcement):
//   - State is lost on cold start / redeploy; a burst right after a cold
//     start is not throttled by earlier history.
//   - Supabase runs many isolates, so a user can exceed 10/min in total
//     across isolates. This is a cheap abuse/cost guard for the Gemini
//     call, not a billing control.
//   - Memory is bounded: at most MAX_TRACKED_USERS user entries are kept;
//     the oldest entry is evicted when the cap is hit, and stale
//     timestamps are pruned on every check.
// The migrations include public.ai_requests / public.match_cache tables;
// this function deliberately does NOT write to them (per scope: no new DB
// tables, no cache). If durable cross-instance limiting is ever needed,
// that is the place to build it — as a separate, approved change.

export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_CALLS = 10;
const MAX_TRACKED_USERS = 10_000;

const hitsByUser = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the oldest call in the window expires (0 when allowed). */
  retryAfterSeconds: number;
}

export function checkRateLimit(
  userId: string,
  now: number = Date.now(),
): RateLimitResult {
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  let hits = hitsByUser.get(userId);
  if (hits) {
    hits = hits.filter((t) => t > windowStart);
  } else {
    hits = [];
    if (hitsByUser.size >= MAX_TRACKED_USERS) {
      // Evict the least-recently-seen user (Map preserves insertion order).
      const oldestKey = hitsByUser.keys().next().value;
      if (oldestKey !== undefined) hitsByUser.delete(oldestKey);
    }
  }

  if (hits.length >= RATE_LIMIT_MAX_CALLS) {
    hitsByUser.set(userId, hits);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((hits[0] + RATE_LIMIT_WINDOW_MS - now) / 1000),
    );
    return { allowed: false, retryAfterSeconds };
  }

  hits.push(now);
  hitsByUser.set(userId, hits);
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Test-only helper: clears all in-memory counters. */
export function clearRateLimits(): void {
  hitsByUser.clear();
}
