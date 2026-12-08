import { useQuery } from '@tanstack/react-query';
import { toSkillInputs, type MatchResult } from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import { getSupabase } from '../lib/supabase';
import {
  fetchRecommendations,
  type RecommendationResult,
} from '../lib/recommendations';
import { useUserSkills } from './useSkills';

/**
 * Recommended matches for the signed-in user. Tries the `recommend-matches`
 * Edge Function first; when it is unavailable (not deployed yet) the
 * deterministic client-side ranking is used and the UI says so.
 */
export function useRecommendations() {
  const { profile, userId } = useAuth();
  const mySkills = useUserSkills(userId);

  return useQuery<RecommendationResult>({
    queryKey: ['recommendations', userId],
    enabled: Boolean(userId && profile?.onboarded && mySkills.data),
    queryFn: async () => {
      const teach = (mySkills.data ?? []).filter(
        item => item.skill_type === 'teach',
      );
      const learn = (mySkills.data ?? []).filter(
        item => item.skill_type === 'learn',
      );
      return fetchRecommendations(getSupabase(), {
        id: userId!,
        teaches: toSkillInputs(teach),
        learns: toSkillInputs(learn),
        preferred_language: profile?.preferred_language ?? null,
        learning_mode: profile?.learning_mode ?? null,
      });
    },
  });
}

export type { MatchResult };
