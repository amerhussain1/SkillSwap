// recommend-matches — Supabase Edge Function (Deno).
//
// POST /functions/v1/recommend-matches
//   Auth: Authorization: Bearer <user JWT> (required; anonymous rejected)
//   Body (optional JSON): { "limit"?: number (default 10, max 20),
//                           "offset"?: number (default 0, max 200) }
//   Returns: { matches: MatchResult[], source: "ai" | "fallback",
//              generated_at: string }
//
// Flow (Master §11):
//   1. Authenticate the caller (supabase.auth.getUser) — 401 otherwise.
//   2. Rate-limit per user (10/min, in-memory; see rate_limit.ts).
//   3. Load the caller's teach/learn skills and eligible candidates from
//      the database using the caller's JWT, so RLS applies. Candidates
//      come from the public_profiles view: active + onboarded users only,
//      safe projection (no phone/email), with average rating / review count.
//      Self, already-connected users and users with a pending/accepted
//      request with the caller are excluded.
//   4. Deterministic skill-overlap filtering FIRST (matching.ts) picks the
//      top 20 candidates, bounding Gemini cost.
//   5. If GEMINI_API_KEY is set, call Gemini with only non-sensitive data
//      (opaque candidate UUID, display name, bio, skills, proficiency,
//      language, learning mode). Strictly validate the model JSON; reject
//      unknown/duplicate IDs, malformed scores, missing fields.
//   6. Re-check every returned candidate's eligibility server-side.
//   7. Any AI failure (no key, invalid JSON, quota/rate limit, timeout
//      ~8s) falls back to deterministic ranking — never fails the request.
//
// The Gemini key is read ONLY from Deno.env (Supabase secret). It is never
// logged, never returned, and never appears in any file in this repo.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.100.0";
import {
  callGemini,
  DEFAULT_GEMINI_MODEL,
  type GeminiMatch,
} from "./gemini.ts";
import {
  daySeed,
  rankCandidates,
  toSkillInputs,
  normalizeSkillName,
  type CallerMatchInput,
  type CandidateMatchInput,
  type ScoredCandidate,
} from "./matching.ts";
import { checkRateLimit } from "./rate_limit.ts";
import { parseRequestParams } from "./validation.ts";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// AI ranking covers the first page of results; deeper pages use the
// deterministic ranking directly (the AI pool is bounded to keep cost low).
const AI_POOL_SIZE = 20;
const MAX_CANDIDATES_SCANNED = 100;

// --- Row shapes returned by PostgREST (RLS-filtered) -----------------------

interface ProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  preferred_language: string | null;
  learning_mode: "online" | "in_person" | "either" | null;
  onboarded: boolean;
  is_active: boolean;
  created_at: string;
}

interface PublicProfileRow extends ProfileRow {
  average_rating: number | null;
  review_count: number | null;
}

interface UserSkillRow {
  user_id: string;
  skill_type: "teach" | "learn";
  proficiency_level: string;
  skills: { name: string; category: string | null } | null;
}

// --- Response shapes (match packages/shared/src/types.ts) ------------------

interface MatchedSkillOut {
  name: string;
  type: "teach" | "learn";
  proficiency_level?: string;
}

interface MatchResultOut {
  candidate_id: string;
  score: number;
  reason: string;
  matched_skills: string[];
  profile: {
    id: string;
    username: string | null;
    display_name: string | null;
    bio: string | null;
    avatar_url: string | null;
    preferred_language: string | null;
    learning_mode: "online" | "in_person" | "either" | null;
    created_at: string;
  };
  teach_skills: MatchedSkillOut[];
  learn_skills: MatchedSkillOut[];
  rating: {
    user_id: string;
    rating_count: number;
    average_rating: number;
    last_review_at: string | null;
  } | null;
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function errorResponse(
  status: number,
  error: string,
  extra?: Record<string, unknown>,
): Response {
  return jsonResponse(status, { error, ...extra });
}

/** Build a MatchResult from a scored candidate + its public profile row. */
function buildMatchResult(
  scored: ScoredCandidate,
  profile: PublicProfileRow,
  teachSkills: MatchedSkillOut[],
  learnSkills: MatchedSkillOut[],
): MatchResultOut {
  const reviewCount = profile.review_count ?? 0;
  return {
    candidate_id: scored.candidate_id,
    score: scored.score,
    reason: scored.reason,
    matched_skills: scored.matched_skills,
    profile: {
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      bio: profile.bio,
      avatar_url: profile.avatar_url,
      preferred_language: profile.preferred_language,
      learning_mode: profile.learning_mode,
      created_at: profile.created_at,
    },
    teach_skills: teachSkills,
    learn_skills: learnSkills,
    rating:
      reviewCount > 0
        ? {
          user_id: profile.id,
          rating_count: reviewCount,
          average_rating: Number(profile.average_rating ?? 0),
          // public_profiles does not carry last_review_at; null is valid.
          last_review_at: null,
        }
        : null,
  };
}

/**
 * Keep only matched skill names that the candidate actually has (compared
 * by normalized name). If Gemini names a skill the candidate does not
 * have, it is dropped; if none survive, the deterministic list is used.
 */
function intersectMatchedSkills(
  claimed: string[],
  candidate: CandidateMatchInput,
  fallback: string[],
): string[] {
  const real = new Set<string>();
  for (const s of [...candidate.teaches, ...candidate.learns]) {
    real.add(normalizeSkillName(s.name));
  }
  const kept = claimed.filter((name) => real.has(normalizeSkillName(name)));
  return kept.length > 0 ? kept : fallback;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return errorResponse(405, "method_not_allowed");
  }

  // --- 1. Authenticate -----------------------------------------------------
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return errorResponse(401, "unauthorized");
  }
  const jwt = authHeader.slice("Bearer ".length).trim();
  if (jwt.length === 0) return errorResponse(401, "unauthorized");

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey =
    Deno.env.get("SUPABASE_ANON_KEY") ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    "";
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("recommend-matches: SUPABASE_URL/ANON_KEY not configured");
    return errorResponse(500, "server_misconfigured");
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });

  const { data: authData, error: authError } = await supabase.auth.getUser(jwt);
  const user = authData?.user ?? null;
  if (authError || !user || user.is_anonymous) {
    return errorResponse(401, "unauthorized");
  }
  const callerId = user.id;

  // --- 2. Rate limit (10/min per user, in-memory) --------------------------
  const rate = checkRateLimit(callerId);
  if (!rate.allowed) {
    return errorResponse(429, "rate_limited", {
      retry_after_seconds: rate.retryAfterSeconds,
    });
  }

  // --- 3. Validate request body -------------------------------------------
  let body: unknown = undefined;
  const rawBody = await req.text();
  if (rawBody.trim().length > 0) {
    try {
      body = JSON.parse(rawBody);
    } catch {
      return errorResponse(400, "invalid_json_body");
    }
  }
  const parsed = parseRequestParams(body);
  if (!parsed.ok) return errorResponse(400, parsed.error);
  const { limit, offset } = parsed.params;

  try {
    // --- 4. Load caller profile + skills (RLS applies via caller JWT) -----
    const { data: callerProfile, error: callerError } = await supabase
      .from("profiles")
      .select(
        "id, username, display_name, bio, avatar_url, preferred_language, learning_mode, onboarded, is_active, created_at",
      )
      .eq("id", callerId)
      .maybeSingle();
    if (callerError) {
      console.error("recommend-matches: caller profile query failed");
      return errorResponse(500, "server_error");
    }
    const caller = callerProfile as ProfileRow | null;
    if (!caller) return errorResponse(404, "profile_not_found");
    if (!caller.onboarded || !caller.is_active) {
      return errorResponse(403, "onboarding_required");
    }

    const { data: callerSkillRows, error: callerSkillsError } = await supabase
      .from("user_skills")
      .select("user_id, skill_type, proficiency_level, skills(name, category)")
      .eq("user_id", callerId);
    if (callerSkillsError) {
      console.error("recommend-matches: caller skills query failed");
      return errorResponse(500, "server_error");
    }
    const callerSkills = (callerSkillRows ?? []) as UserSkillRow[];
    const callerInput: CallerMatchInput = {
      id: callerId,
      teaches: toSkillInputs(
        callerSkills.filter((r) => r.skill_type === "teach"),
      ),
      learns: toSkillInputs(
        callerSkills.filter((r) => r.skill_type === "learn"),
      ),
      preferred_language: caller.preferred_language,
      learning_mode: caller.learning_mode,
    };

    // --- 5. Exclude already-connected / pending-request users --------------
    // Quality filter only (not a security boundary): if these lookups fail,
    // continue without the exclusion rather than failing the request.
    const excludedIds = new Set<string>();
    try {
      const [{ data: connRows }, { data: reqRows }] = await Promise.all([
        supabase
          .from("connections")
          .select("user_a_id, user_b_id")
          .or(`user_a_id.eq.${callerId},user_b_id.eq.${callerId}`),
        supabase
          .from("connection_requests")
          .select("requester_id, recipient_id")
          .or(`requester_id.eq.${callerId},recipient_id.eq.${callerId}`)
          .in("status", ["pending", "accepted"]),
      ]);
      for (const row of (connRows ?? []) as { user_a_id: string; user_b_id: string }[]) {
        excludedIds.add(row.user_a_id === callerId ? row.user_b_id : row.user_a_id);
      }
      for (const row of (reqRows ?? []) as { requester_id: string; recipient_id: string }[]) {
        excludedIds.add(
          row.requester_id === callerId ? row.recipient_id : row.requester_id,
        );
      }
    } catch (error) {
      console.error("recommend-matches: exclusion lookup failed, continuing");
    }

    // --- 6. Load eligible candidates (public_profiles view) ----------------
    // The view returns active + onboarded users only, with a safe public
    // projection (no phone/email) and rating aggregates.
    const { data: candidateRows, error: candidatesError } = await supabase
      .from("public_profiles")
      .select(
        "id, username, display_name, bio, avatar_url, preferred_language, learning_mode, created_at, average_rating, review_count",
      )
      .neq("id", callerId)
      .limit(MAX_CANDIDATES_SCANNED);
    if (candidatesError) {
      console.error("recommend-matches: candidate query failed");
      return errorResponse(500, "server_error");
    }
    const profiles = ((candidateRows ?? []) as PublicProfileRow[]).filter(
      (p) => !excludedIds.has(p.id),
    );
    if (profiles.length === 0) {
      return jsonResponse(200, {
        matches: [],
        source: "fallback",
        generated_at: new Date().toISOString(),
      });
    }

    const profileById = new Map(profiles.map((p) => [p.id, p]));
    const candidateIds = profiles.map((p) => p.id);

    const { data: skillRows, error: skillsError } = await supabase
      .from("user_skills")
      .select("user_id, skill_type, proficiency_level, skills(name, category)")
      .in("user_id", candidateIds);
    if (skillsError) {
      console.error("recommend-matches: candidate skills query failed");
      return errorResponse(500, "server_error");
    }
    const skillsByUser = new Map<string, UserSkillRow[]>();
    for (const row of (skillRows ?? []) as UserSkillRow[]) {
      const list = skillsByUser.get(row.user_id) ?? [];
      list.push(row);
      skillsByUser.set(row.user_id, list);
    }

    const candidates: CandidateMatchInput[] = [];
    const usernames = new Map<string, string | null>();
    const teachOut = new Map<string, MatchedSkillOut[]>();
    const learnOut = new Map<string, MatchedSkillOut[]>();
    for (const profile of profiles) {
      const rows = skillsByUser.get(profile.id) ?? [];
      const teaches = toSkillInputs(rows.filter((r) => r.skill_type === "teach"));
      const learns = toSkillInputs(rows.filter((r) => r.skill_type === "learn"));
      candidates.push({
        id: profile.id,
        display_name: profile.display_name,
        bio: profile.bio,
        preferred_language: profile.preferred_language,
        learning_mode: profile.learning_mode,
        teaches,
        learns,
        created_at: profile.created_at,
      });
      usernames.set(profile.id, profile.username);
      teachOut.set(
        profile.id,
        teaches.slice(0, 12).map((s) => ({
          name: s.name,
          type: "teach" as const,
          proficiency_level: s.proficiency_level,
        })),
      );
      learnOut.set(
        profile.id,
        learns.slice(0, 12).map((s) => ({
          name: s.name,
          type: "learn" as const,
          proficiency_level: s.proficiency_level,
        })),
      );
    }

    // --- 7. Deterministic ranking FIRST (pre-filter + fallback) ------------
    const seed = daySeed();
    const ranked = rankCandidates(callerInput, candidates, {
      requireComplementary: true,
      limit: offset + limit,
      seed,
    });
    if (ranked.length === 0) {
      return jsonResponse(200, {
        matches: [],
        source: "fallback",
        generated_at: new Date().toISOString(),
      });
    }
    const rankedById = new Map(ranked.map((r) => [r.candidate_id, r]));

    const toMatchResult = (scored: ScoredCandidate): MatchResultOut | null => {
      const profile = profileById.get(scored.candidate_id);
      if (!profile) return null; // eligibility re-check: must still exist
      return buildMatchResult(
        scored,
        profile,
        teachOut.get(scored.candidate_id) ?? [],
        learnOut.get(scored.candidate_id) ?? [],
      );
    };

    const fallbackMatches = (): MatchResultOut[] => {
      const out: MatchResultOut[] = [];
      for (const scored of ranked.slice(offset, offset + limit)) {
        const result = toMatchResult(scored);
        if (result) out.push(result);
      }
      return out;
    };

    // --- 8. Gemini (only when a key is configured and page is in range) ---
    const geminiKey = Deno.env.get("GEMINI_API_KEY") ?? "";
    const geminiModel =
      Deno.env.get("GEMINI_MODEL") ?? DEFAULT_GEMINI_MODEL;

    // AI ranking covers the first AI_POOL_SIZE results; deeper pages use
    // the deterministic ranking directly.
    if (geminiKey.length === 0 || offset >= AI_POOL_SIZE) {
      return jsonResponse(200, {
        matches: fallbackMatches(),
        source: "fallback",
        generated_at: new Date().toISOString(),
      });
    }

    const aiPool = ranked.slice(0, AI_POOL_SIZE);
    const aiCandidates = aiPool
      .map((s) => candidates.find((c) => c.id === s.candidate_id))
      .filter((c): c is CandidateMatchInput => c !== undefined);

    const aiResult = await callGemini({
      apiKey: geminiKey,
      model: geminiModel,
      caller: callerInput,
      candidates: aiCandidates,
      usernames,
    });

    if (!aiResult.ok) {
      // Log only the failure class — never the prompt, key, or user data.
      console.error(`recommend-matches: gemini failed (${aiResult.reason})`);
      return jsonResponse(200, {
        matches: fallbackMatches(),
        source: "fallback",
        generated_at: new Date().toISOString(),
      });
    }

    // --- 9. Re-check eligibility + build AI results ------------------------
    const aiMatches: MatchResultOut[] = [];
    for (const geminiMatch of aiResult.matches as GeminiMatch[]) {
      const deterministic = rankedById.get(geminiMatch.candidate_id);
      const profile = profileById.get(geminiMatch.candidate_id);
      const candidate = aiCandidates.find(
        (c) => c.id === geminiMatch.candidate_id,
      );
      // Eligibility re-check: must be in the server-supplied pool and
      // still an eligible candidate. Anything else is dropped.
      if (!deterministic || !profile || !candidate) continue;
      const matchedSkills = intersectMatchedSkills(
        geminiMatch.matched_skills,
        candidate,
        deterministic.matched_skills,
      );
      aiMatches.push(
        buildMatchResult(
          {
            candidate_id: geminiMatch.candidate_id,
            score: geminiMatch.score,
            reason: geminiMatch.reason,
            matched_skills: matchedSkills,
            matched: deterministic.matched,
          },
          profile,
          teachOut.get(geminiMatch.candidate_id) ?? [],
          learnOut.get(geminiMatch.candidate_id) ?? [],
        ),
      );
    }

    if (aiMatches.length === 0) {
      // All AI entries failed the eligibility re-check: fall back.
      console.error("recommend-matches: gemini matches failed eligibility re-check");
      return jsonResponse(200, {
        matches: fallbackMatches(),
        source: "fallback",
        generated_at: new Date().toISOString(),
      });
    }

    aiMatches.sort((a, b) => b.score - a.score);
    return jsonResponse(200, {
      matches: aiMatches.slice(offset, offset + limit),
      source: "ai",
      generated_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("recommend-matches: unexpected error");
    return errorResponse(500, "server_error");
  }
});
