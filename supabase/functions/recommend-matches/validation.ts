// Pure request + Gemini-output validation for recommend-matches.
//
// Manual validation (no Zod dependency in the Edge Function runtime) that
// mirrors the shared schemas in packages/shared/src/schemas.ts:
//   - geminiRecommendationSchema: { matches: [{ candidate_id uuid,
//     score 0-100, reason 3-280 chars, matched_skills <= 6 strings }] }
//   - recommendationResponseSchema: { matches, source, generated_at }
//
// Strictness rules (Master §11 step 7): unknown candidate IDs, duplicate
// IDs, malformed scores and missing fields are rejected. Invalid *entries*
// are dropped; if the payload itself is malformed or no entry survives,
// the whole AI result is rejected and the caller falls back to deterministic
// ranking. Nothing here logs or returns secrets or personal data.

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** Strip control characters (incl. newlines) from model-supplied text. */
export function sanitizeText(value: string): string {
  // Keep printable text only; collapse whitespace.
  return value
    .replace(/[^\P{Cc}\t\n]/gu, "")
    .replace(/[\t\n\r]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Request body: { limit?: number, offset?: number }
// ---------------------------------------------------------------------------

export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 20;
export const MAX_OFFSET = 200;

export interface RequestParams {
  limit: number;
  offset: number;
}

export type ParseResult =
  | { ok: true; params: RequestParams }
  | { ok: false; error: string };

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(value)));
}

/**
 * Validate the optional JSON request body. An empty/absent body is valid
 * and yields defaults. Unknown fields are ignored.
 */
export function parseRequestParams(body: unknown): ParseResult {
  if (body === undefined || body === null) {
    return { ok: true, params: { limit: DEFAULT_LIMIT, offset: 0 } };
  }
  if (typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "request body must be a JSON object" };
  }
  const record = body as Record<string, unknown>;

  let limit = DEFAULT_LIMIT;
  if (record.limit !== undefined) {
    if (typeof record.limit !== "number" || !Number.isFinite(record.limit)) {
      return { ok: false, error: "limit must be a number" };
    }
    limit = clampInt(record.limit, 1, MAX_LIMIT);
  }

  let offset = 0;
  if (record.offset !== undefined) {
    if (typeof record.offset !== "number" || !Number.isFinite(record.offset)) {
      return { ok: false, error: "offset must be a number" };
    }
    offset = clampInt(record.offset, 0, MAX_OFFSET);
  }

  return { ok: true, params: { limit, offset } };
}

// ---------------------------------------------------------------------------
// Gemini output: { matches: [{ candidate_id, score, reason, matched_skills }] }
// (a bare array is also accepted for robustness)
// ---------------------------------------------------------------------------

export interface GeminiMatch {
  candidate_id: string;
  score: number;
  reason: string;
  matched_skills: string[];
}

export type GeminiValidationResult =
  | { ok: true; matches: GeminiMatch[] }
  | { ok: false; error: string };

const MAX_GEMINI_MATCHES = 60;
const MAX_MATCHED_SKILLS = 6;
const MAX_SKILL_NAME_LEN = 60;
const MAX_REASON_LEN = 280;
const MIN_REASON_LEN = 3;

/**
 * Strictly validate one model-supplied match entry. Returns the cleaned
 * entry, or null when the entry must be rejected (unknown/duplicate ID,
 * malformed score, missing/short reason). `allowedIds` is the exact set of
 * candidate IDs the server sent to Gemini; anything else is rejected.
 */
function validateGeminiEntry(
  entry: unknown,
  allowedIds: ReadonlySet<string>,
  seenIds: Set<string>,
): GeminiMatch | null {
  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
    return null;
  }
  const item = entry as Record<string, unknown>;

  if (!isUuid(item.candidate_id)) return null;
  const candidateId = item.candidate_id as string;
  if (!allowedIds.has(candidateId)) return null; // unknown ID: reject
  if (seenIds.has(candidateId)) return null; // duplicate ID: reject
  seenIds.add(candidateId);

  if (typeof item.score !== "number" || !Number.isFinite(item.score)) {
    return null; // malformed score: reject
  }
  const score = Math.round(item.score);
  if (score < 0 || score > 100) return null;

  if (typeof item.reason !== "string") return null;
  const reason = sanitizeText(item.reason);
  if (reason.length < MIN_REASON_LEN) return null; // missing/too-short reason
  // Over-long reasons are truncated, not rejected, so one verbose entry
  // cannot discard an otherwise good ranking.

  let matchedSkills: string[] = [];
  if (Array.isArray(item.matched_skills)) {
    const seen = new Set<string>();
    for (const raw of item.matched_skills) {
      if (typeof raw !== "string") continue;
      const name = sanitizeText(raw);
      if (name.length === 0 || name.length > MAX_SKILL_NAME_LEN) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      matchedSkills.push(name);
      if (matchedSkills.length >= MAX_MATCHED_SKILLS) break;
    }
  }

  return {
    candidate_id: candidateId,
    score,
    reason: reason.slice(0, MAX_REASON_LEN),
    matched_skills: matchedSkills,
  };
}

export function validateGeminiOutput(
  data: unknown,
  allowedIds: ReadonlySet<string>,
): GeminiValidationResult {
  let rawMatches: unknown;
  if (Array.isArray(data)) {
    rawMatches = data;
  } else if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    rawMatches = (data as Record<string, unknown>).matches;
  } else {
    return { ok: false, error: "model output is not a JSON object or array" };
  }

  if (!Array.isArray(rawMatches)) {
    return { ok: false, error: "model output has no matches array" };
  }
  if (rawMatches.length > MAX_GEMINI_MATCHES) {
    return { ok: false, error: "model returned too many matches" };
  }

  const seenIds = new Set<string>();
  const matches: GeminiMatch[] = [];
  for (const entry of rawMatches) {
    const valid = validateGeminiEntry(entry, allowedIds, seenIds);
    if (valid) matches.push(valid);
  }

  if (matches.length === 0) {
    return { ok: false, error: "model returned no valid matches" };
  }
  return { ok: true, matches };
}
