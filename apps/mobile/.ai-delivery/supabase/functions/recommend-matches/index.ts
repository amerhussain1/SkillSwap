// Supabase Edge Function: recommend-matches
// =========================================
// Gemini-powered match recommendations for SkillSwap.
//
// Contract (validated by apps/mobile via @skillswap/shared's
// recommendationResponseSchema — DO NOT change the response shape without
// updating that schema):
//
//   { matches: [{
//       candidate_id, score (0-100), reason (1-400 chars),
//       matched_skills: string[] (skill names),
//       profile: { id, username?, display_name?, bio?, avatar_url?,
//                  preferred_language?, learning_mode?, created_at },
//       teach_skills: { name, type: teach|learn, proficiency_level? }[],
//       learn_skills:  { name, type: teach|learn, proficiency_level? }[],
//       rating?: { user_id, rating_count, average_rating, last_review_at? }
//     }],
//     source: "ai", generated_at }
//
// Behavior:
// - 401 when the caller is not authenticated (standard Supabase JWT).
// - Reads candidates through theCaller's JWT (same RLS visibility as the
//   app), writes match_cache through the service-role key.
// - Calls Gemini (GEMINI_API_KEY secret, GEMINI_MODEL optional env,
//   default "gemini-2.0-flash") with response_mime_type=application/json.
// - Only the caller's genuinely complementary candidates (overlap between
//   what the caller learns and what a candidate teaches, plus the reverse)
//   are sent; unknown IDs / fabricated skills returned by the model are
//   filtered out, scores clamped to 0-100, results sorted and capped.
// - On any AI failure the function returns 503 with a JSON error; the
//   mobile app treats that as its signal to use the deterministic local
//   ranking instead (source stays "fallback" in the UI).

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const CORRS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORRS, 'Content-Type': 'application/json' },
  });

const DEFAULT_MODEL = 'gemini-3.8-flash';
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 25;
const AI_TIMEOUT_MS = 25_000;
const CACHE_TTL_MIN = 30;

// ---------------------------------------------------------------------------
// Types mirroring the shared schema
// ---------------------------------------------------------------------------

interface MatchedSkill {
  name: string;
  type: 'teach' | 'learn';
  proficiency_level?: string;
}

interface CandidateRow {
  profile: {
    id: string;
    username: string | null;
    display_name: string | null;
    bio: string | null;
    avatar_url: string | null;
    preferred_language: string | null;
    learning_mode: string | null;
    created_at: string;
    average_rating: number | null;
    review_count: number | null;
  };
  teaches: MatchedSkill[];
  learns: MatchedSkill[];
}

// Response schema — keep in lockstep with @skillswap/shared.
const matchSchema = z.object({
  candidate_id: z.string().uuid(),
  score: z.number().min(0).max(100),
  reason: z.string().min(1).max(400),
  matched_skills: z.array(z.string()).max(12).default([]),
});
const aiResponseSchema = z.object({ matches: z.array(matchSchema) });

// ---------------------------------------------------------------------------
// Gemini call
// ---------------------------------------------------------------------------

interface GeminiInfo {
  candidate_id: string;
  display_name: string | null;
  bio: string | null;
  average_rating: number | null;
  review_count: number | null;
  teaching: string[];
  learning: string[];
}

function buildPrompt(caller: {
  display_name: string | null;
  can_teach: string[];
  wants_to_learn: string[];
  preferred_language: string | null;
  learning_mode: string | null;
  limit: number;
}, candidates: GeminiInfo[]): string {
  const callerBlock = JSON.stringify({
    display_name: caller.display_name,
    can_teach: caller.can_teach,
    wants_to_learn: caller.wants_to_learn,
    preferred_language: caller.preferred_language,
    meeting_preference: caller.learning_mode,
  });

  const candidateBlock = candidates.map(c =>
    JSON.stringify({
      candidate_id: c.candidate_id,
      display_name: c.display_name,
      bio: c.bio,
      teaches: c.teaching,
      learns: c.learning,
      average_rating: c.average_rating,
      review_count: c.review_count,
    }),
  );

  return [
    'You are the matchmaker for SkillSwap, an app where people trade skills.',
    'Rank the candidate profiles for the caller below.',
    'Ranking criteria in priority order:',
    '1. Complementarity: candidates who teach what the caller wants to learn',
    '   and learn what the caller can teach rank highest; mutual pairs with',
    '   several overlapping skills beat single-skill pairs.',
    '2. Practical fit: shared preferred language, compatible meeting',
    '   preference (online / in_person / either), fuller bios.',
    '3. Trust signals: higher average_rating and review_count help, but a',
    '   perfect skill match outranks ratings.',
    'Personalize each "reason" (max 200 characters) naming 1-2 concrete',
    'skills, friendly and specific.',
    'Only include candidates from the provided list. Return the best',
    `${caller.limit} candidates max, strongest first.`,
    'matched_skills must be EXACT skill-name strings, taken only from the',
    'skills the candidate teaches that the caller is learning (plus the',
    'reverse: caller teaches, candidate learns). Use [] when unsure.',
    'scores are integers 0-100.',
    '',
    'CALLER:',
    callerBlock,
    '',
    'CANDIDATES:',
    ...candidateBlock,
    '',
    'Answer with ONLY a JSON object of the form:',
    '{"matches":[{"candidate_id":"<uuid>","score":<0-100>,"reason":"<1-400 chars>","matched_skills":["<skill name>"]}]}',
    'No markdown, no code fences, no extra keys.',
  ].join('\n');
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
): Promise<{ matches: z.infer<typeof matchSchema>[] }> {
  try {
    return await generate(apiKey, model, prompt);
  } catch (err) {
    // Model retirement self-healing: Google retires model names over time
    // and their 404 names the recommended replacement
    // ("models/gemini-X-flash is no longer available…"). Retry once with
    // that model so a retired default never breaks matching.
    const message = err instanceof Error ? err.message : String(err);
    const recommended = message.match(/models\/([a-z0-9.-]+)\s+is no longer available/i)?.[1];
    if (recommended && recommended !== model) {
      return await generate(apiKey, recommended, prompt);
    }
    throw err;
  }
}

async function generate(
  apiKey: string,
  model: string,
  prompt: string,
): Promise<{ matches: z.infer<typeof matchSchema>[] }> {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? '')
    .join('');
  if (!text) throw new Error('Gemini returned no text content');

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Some models still wrap JSON in fences — fall back to first brace block.
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('Gemini output was not JSON');
    parsed = JSON.parse(text.slice(start, end + 1));
  }

  const validated = aiResponseSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error(`Gemini output failed schema: ${validated.error.issues.slice(0, 3).map(i => i.path.join('.') + ' ' + i.message).join('; ')}`);
  }
  return validated.data;
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORRS });
  }
  if (req.method !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return json(401, { error: 'Missing Authorization bearer token' });
    }

    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    // Newer edge runtimes do NOT auto-inject the service role key; it is
    // optional here and used only for the match_cache write. All reads go
    // through the caller's own JWT (RLS lets users read their own profile
    // and skills).
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !supabaseAnonKey) {
      return json(500, { error: 'Function environment is not configured' });
    }

    // Caller-authenticated client (honors RLS exactly like the app reads).
    const authed = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await authed.auth.getUser();
    if (userError || !userData?.user) {
      return json(401, { error: 'Invalid or expired token' });
    }
    const me = userData.user.id;

    // Parse request body (optional limit).
    let limit = DEFAULT_LIMIT;
    try {
      const body = await req.json();
      if (Number.isInteger(body?.limit) && (body.limit as number) > 0) {
        limit = Math.min(body.limit as number, MAX_LIMIT);
      }
    } catch {
      // No body or invalid JSON → default limit.
    }

    // Caller profile must exist and be onboarded (read via own JWT; RLS
    // allows reading your own profile row).
    const service = serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;
    const { data: myProfile, error: myProfileError } = await authed
      .from('profiles')
      .select('id, display_name, preferred_language, learning_mode, onboarded')
      .eq('id', me)
      .single();
    if (myProfileError) {
      return json(500, { error: `Failed to read caller profile: ${myProfileError.message}` });
    }
    if (!myProfile || !myProfile.onboarded) {
      return json(400, { error: 'Caller profile is missing or not onboarded' });
    }

    // Caller skills (read via own JWT; the user_skills policy allows all
    // authenticated reads).
    const { data: mySkills, error: mySkillsError } = await authed
      .from('user_skills')
      .select('skill_type, proficiency_level, skill:skills(name)')
      .eq('user_id', me);
    if (mySkillsError) {
      return json(500, { error: `Failed to read caller skills: ${mySkillsError.message}` });
    }
    const myTeachNames: string[] = [];
    const myLearnNames: string[] = [];
    const myTeach: MatchedSkill[] = [];
    const myLearn: MatchedSkill[] = [];
    for (const row of mySkills ?? []) {
      const skill = row.skill as { name: string } | null;
      if (!skill) continue;
      const m: MatchedSkill = {
        name: skill.name,
        type: row.skill_type as 'teach' | 'learn',
        proficiency_level: row.proficiency_level ?? undefined,
      };
      if (m.type === 'teach') {
        myTeach.push(m);
        myTeachNames.push(m.name);
      } else {
        myLearn.push(m);
        myLearnNames.push(m.name);
      }
    }
    if (myTeachNames.length === 0 && myLearnNames.length === 0) {
      return json(400, { error: 'Caller has no skills registered yet' });
    }

    // Candidate profiles the caller may see (same visibility as the app view):
    // active + onboarded, excluding the caller, up to 80 rows.
    const { data: profiles, error: profilesError } = await authed
      .from('public_profiles')
      .select(
        'id, username, display_name, bio, avatar_url, preferred_language, learning_mode, created_at, average_rating, review_count',
      )
      .neq('id', me)
      .order('created_at', { ascending: false })
      .limit(80);
    if (profilesError) {
      return json(500, { error: `Failed to fetch candidates: ${profilesError.message}` });
    }
    const profileRows = (profiles ?? []) as Array<
      CandidateRow['profile'] & { average_rating: number | null; review_count: number | null }
    >;
    if (profileRows.length === 0) {
      return json(200, { matches: [], source: 'ai', generated_at: new Date().toISOString() });
    }

    // Candidate skills.
    const ids = profileRows.map(p => p.id);
    const { data: assignments, error: skillsError } = await authed
      .from('user_skills')
      .select('user_id, skill_type, proficiency_level, skill:skills(id, name)')
      .in('user_id', ids);
    if (skillsError) {
      return json(500, { error: `Failed to fetch candidate skills: ${skillsError.message}` });
    }

    const byUser = new Map<string, CandidateRow>();
    for (const profile of profileRows) {
      byUser.set(profile.id, { profile, teaches: [], learns: [] });
    }
    for (const row of (assignments ?? []) as Array<{
      user_id: string;
      skill_type: string;
      proficiency_level: string | null;
      skill: { id: string; name: string } | null;
    }>) {
      const candidate = byUser.get(row.user_id);
      if (!candidate || !row.skill) continue;
      const m: MatchedSkill = {
        name: row.skill.name,
        type: row.skill_type === 'teach' ? 'teach' : 'learn',
        proficiency_level: row.proficiency_level ?? undefined,
      };
      if (m.type === 'teach') candidate.teaches.push(m);
      else candidate.learns.push(m);
    }

    // Keep only genuinely complementary candidates (any overlap in either
    // direction) — this is a hard floor; Gemini only ranks within this pool.
    const complementary = [...byUser.values()].filter(c => {
      const teachesForMe = c.teaches.some(m => myLearnNames.includes(m.name));
      const learnsFromMe = c.learns.some(m => myTeachNames.includes(m.name));
      return teachesForMe || learnsFromMe;
    });
    if (complementary.length === 0) {
      // Real (empty) result — not an error.
      return json(200, { matches: [], source: 'ai', generated_at: new Date().toISOString() });
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return json(503, { error: 'GEMINI_API_KEY is not configured for this project' });
    }
    const model = Deno.env.get('GEMINI_MODEL') || DEFAULT_MODEL;

    const prompt = buildPrompt(
      {
        display_name: myProfile.display_name,
        can_teach: myTeachNames,
        wants_to_learn: myLearnNames,
        preferred_language: myProfile.preferred_language,
        learning_mode: myProfile.learning_mode,
        limit,
      },
      complementary.map(c => ({
        candidate_id: c.profile.id,
        display_name: c.profile.display_name,
        bio: c.profile.bio,
        average_rating: c.profile.average_rating,
        review_count: c.profile.review_count,
        teaching: c.teaches.map(m => m.name),
        learning: c.learns.map(m => m.name),
      })),
    );

    const ai = await callGemini(apiKey, model, prompt);

    // Trust-but-verify: keep only real candidates, re-derive matched skills
    // from the database (never trust model-fabricated skill names), clamp
    // scores, cap the count, sort strongest-first.
    const cap = Math.max(1, Math.min(limit, MAX_LIMIT));
    const verified = ai.matches
      .filter(m => byUser.has(m.candidate_id))
      .slice(0, cap)
      .sort((a, b) => b.score - a.score)
      .map(m => {
        const candidate = byUser.get(m.candidate_id)!;
        const matched: string[] = [
          ...m.matched_skills.filter(
            name =>
              myLearnNames.includes(name) &&
              candidate.teaches.some(t => t.name === name),
          ),
          ...m.matched_skills.filter(
            name =>
              myTeachNames.includes(name) &&
              candidate.learns.some(t => t.name === name),
          ),
        ];
        const matchedSkills = [...new Set(matched)].slice(0, 12);
        return { candidate: m, data: candidate, matchedSkills };
      });

    const generatedAt = new Date().toISOString();
    const matches = verified.map(({ candidate, data, matchedSkills }) => ({
      candidate_id: candidate.candidate_id,
      score: Math.round(Math.min(100, Math.max(0, candidate.score))),
      reason: candidate.reason.slice(0, 400),
      matched_skills: matchedSkills,
      profile: {
        id: data.profile.id,
        username: data.profile.username,
        display_name: data.profile.display_name,
        bio: data.profile.bio,
        avatar_url: data.profile.avatar_url,
        preferred_language: data.profile.preferred_language,
        learning_mode: data.profile.learning_mode,
        created_at: data.profile.created_at,
      },
      teach_skills: data.teaches,
      learn_skills: data.learns,
      rating:
        (data.profile.review_count ?? 0) > 0 &&
        data.profile.average_rating !== null
          ? {
              user_id: data.profile.id,
              rating_count: data.profile.review_count!,
              average_rating: data.profile.average_rating!,
              last_review_at: null,
            }
          : null,
    }));

    const response = { matches, source: 'ai' as const, generated_at: generatedAt };

    // Cache the payload for future "cache" reads (non-fatal on failure;
    // skipped entirely when no service role key is configured).
    if (service) {
      try {
        await service.from('match_cache').upsert({
          user_id: me,
          payload: response,
          source: 'ai',
          generated_at: generatedAt,
          expires_at: new Date(Date.now() + CACHE_TTL_MIN * 60_000).toISOString(),
        });
      } catch (cacheErr) {
        console.warn('match_cache write failed:', cacheErr);
      }
    }

    return json(200, response);
  } catch (err) {
    console.error('recommend-matches failed:', err);
    const message = err instanceof Error ? err.message : String(err);
    return json(503, { error: `AI matching is unavailable: ${message}` });
  }
});


