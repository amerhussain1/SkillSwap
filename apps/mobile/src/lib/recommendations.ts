import {
  rankCandidates,
  recommendationResponseSchema,
  toSkillInputs,
  type CallerMatchInput,
  type CandidateMatchInput,
  type MatchResult,
  type MatchedSkill,
  type PublicProfile,
  type RecommendationSource,
} from '@skillswap/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@skillswap/shared';

export interface RecommendationResult {
  matches: MatchResult[];
  source: RecommendationSource;
}

type Client = SupabaseClient<Database>;

export interface CandidateRow {
  profile: PublicProfile & {
    average_rating: number | null;
    review_count: number;
  };
  teaches: MatchedSkill[];
  learns: MatchedSkill[];
}

/**
 * Tries the `recommend-matches` Edge Function (Gemini) first and validates
 * its response against the shared schema. The function is not deployed yet
 * (there is no supabase/functions directory in this repo), so in practice
 * the call fails and the deterministic client-side ranking below is used.
 * Either way the returned `source` tells the UI which path produced the
 * list — nothing is silently presented as AI when it is not.
 */
export async function fetchRecommendations(
  client: Client,
  caller: CallerMatchInput & { id: string },
  limit = 12,
): Promise<RecommendationResult> {
  try {
    const { data, error } = await client.functions.invoke('recommend-matches', {
      body: { limit },
    });
    if (!error && data) {
      const parsed = recommendationResponseSchema.safeParse(data);
      if (parsed.success) {
        return { matches: parsed.data.matches, source: parsed.data.source };
      }
    }
  } catch {
    // Edge Function unavailable / not deployed — fall through to local ranking.
  }

  return {
    matches: await rankCandidatesLocally(client, caller, limit),
    source: 'fallback',
  };
}

/** Deterministic client-side ranking using the shared matching helpers. */
export async function rankCandidatesLocally(
  client: Client,
  caller: CallerMatchInput & { id: string },
  limit = 12,
): Promise<MatchResult[]> {
  const { data: profiles, error: profilesError } = await client
    .from('public_profiles')
    .select('*')
    .neq('id', caller.id)
    .limit(40);
  if (profilesError) throw profilesError;
  if (!profiles || profiles.length === 0) return [];

  const ids = profiles.map(profile => profile.id);
  // The generated Database types carry no FK relationships, so the
  // embedded skills join cannot be inferred — cast to the known row shape.
  interface AssignmentRow {
    user_id: string;
    skill_type: 'teach' | 'learn';
    proficiency_level: string;
    skill: { id: string; name: string; category: string } | null;
  }
  const { data: assignments, error: skillsError } = (await client
    .from('user_skills')
    .select(
      'user_id, skill_type, proficiency_level, skill:skills(id, name, category)',
    )
    .in('user_id', ids)) as unknown as {
    data: AssignmentRow[] | null;
    error: { message: string } | null;
  };
  if (skillsError) throw skillsError;

  const byUser = new Map<string, CandidateRow>();
  for (const profile of profiles) {
    byUser.set(profile.id, {
      profile: {
        id: profile.id,
        username: profile.username,
        display_name: profile.display_name,
        bio: profile.bio,
        avatar_url: profile.avatar_url,
        preferred_language: profile.preferred_language,
        learning_mode: profile.learning_mode,
        created_at: profile.created_at,
        average_rating: profile.average_rating,
        review_count: profile.review_count,
      },
      teaches: [],
      learns: [],
    });
  }
  for (const row of assignments ?? []) {
    const candidate = byUser.get(row.user_id);
    if (!candidate || !row.skill) continue;
    const skill: MatchedSkill = {
      name: row.skill.name,
      type: row.skill_type,
      proficiency_level:
        row.proficiency_level as MatchedSkill['proficiency_level'],
    };
    if (row.skill_type === 'teach') candidate.teaches.push(skill);
    else candidate.learns.push(skill);
  }

  const candidates: CandidateMatchInput[] = [...byUser.values()].map(
    candidate => ({
      id: candidate.profile.id,
      display_name: candidate.profile.display_name,
      bio: candidate.profile.bio,
      preferred_language: candidate.profile.preferred_language,
      learning_mode: candidate.profile.learning_mode,
      teaches: toSkillInputs(candidate.teaches),
      learns: toSkillInputs(candidate.learns),
      created_at: candidate.profile.created_at,
    }),
  );

  const scored = rankCandidates(caller, candidates, { limit });
  return scored.map(item => {
    const candidate = byUser.get(item.candidate_id)!;
    return {
      candidate_id: item.candidate_id,
      score: item.score,
      reason: item.reason,
      matched_skills: item.matched_skills,
      profile: candidate.profile,
      teach_skills: candidate.teaches,
      learn_skills: candidate.learns,
      rating:
        candidate.profile.review_count > 0 &&
        candidate.profile.average_rating !== null
          ? {
              user_id: item.candidate_id,
              rating_count: candidate.profile.review_count,
              average_rating: candidate.profile.average_rating,
              last_review_at: null,
            }
          : null,
    };
  });
}
