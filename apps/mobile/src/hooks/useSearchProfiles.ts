import { useQuery } from '@tanstack/react-query';
import type {
  LearningMode,
  ProficiencyLevel,
  PublicProfile,
} from '@skillswap/shared';
import { getSupabase } from '../lib/supabase';
import type { UserSkillWithSkill } from './useSkills';

export interface SearchFilters {
  query: string;
  skill: string;
  category: string;
  proficiency: ProficiencyLevel | '';
  language: string;
  learningMode: LearningMode | '';
}

export const emptyFilters: SearchFilters = {
  query: '',
  skill: '',
  category: '',
  proficiency: '',
  language: '',
  learningMode: '',
};

export interface SearchResultProfile extends PublicProfile {
  average_rating: number | null;
  review_count: number;
  teaches: UserSkillWithSkill[];
  learns: UserSkillWithSkill[];
}

export function hasActiveFilters(filters: SearchFilters): boolean {
  return Object.values(filters).some(value => value !== '');
}

/**
 * Searches the public profile projection (never phone numbers). Skill,
 * category and proficiency filters are resolved through user_skills first,
 * then the remaining filters apply on the public view.
 */
export function useSearchProfiles(filters: SearchFilters, myId: string | null) {
  return useQuery({
    queryKey: ['search-profiles', filters, myId],
    enabled: Boolean(myId),
    queryFn: async (): Promise<SearchResultProfile[]> => {
      const client = getSupabase();
      let skillUserIds: string[] | null = null;

      if (filters.skill || filters.category || filters.proficiency) {
        // Inner-join the skill catalogue so the name/category filter runs
        // server-side instead of downloading every assignment.
        let skillQuery = client
          .from('user_skills')
          .select('user_id, skill:skills!inner(id, name, category)')
          .limit(500);
        const wanted = filters.skill.trim().replace(/[%_]/g, '');
        if (wanted) skillQuery = skillQuery.ilike('skill.name', `%${wanted}%`);
        if (filters.category)
          skillQuery = skillQuery.eq('skill.category', filters.category);
        if (filters.proficiency)
          skillQuery = skillQuery.eq('proficiency_level', filters.proficiency);
        const { data, error } = await skillQuery;
        if (error) throw error;
        skillUserIds = [...new Set((data ?? []).map(row => row.user_id))];
        if (skillUserIds.length === 0) return [];
      }

      let query = client.from('public_profiles').select('*').neq('id', myId!);
      if (skillUserIds) query = query.in('id', skillUserIds);
      const text = filters.query.trim();
      if (text) {
        const like = `%${text.replace(/[%_]/g, '')}%`;
        query = query.or(
          `display_name.ilike.${like},username.ilike.${like},bio.ilike.${like}`,
        );
      }
      if (filters.language)
        query = query.eq('preferred_language', filters.language);
      if (filters.learningMode)
        query = query.eq('learning_mode', filters.learningMode);
      const { data: profiles, error: profilesError } = await query.limit(40);
      if (profilesError) throw profilesError;
      if (!profiles || profiles.length === 0) return [];

      const ids = profiles.map(profile => profile.id);
      const { data: assignments, error: skillsError } = await client
        .from('user_skills')
        .select('*, skill:skills(*)')
        .in('user_id', ids);
      if (skillsError) throw skillsError;

      return profiles.map(profile => {
        const mine = (assignments ?? []).filter(
          row => row.user_id === profile.id,
        ) as unknown as UserSkillWithSkill[];
        return {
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
          teaches: mine.filter(row => row.skill_type === 'teach'),
          learns: mine.filter(row => row.skill_type === 'learn'),
        };
      });
    },
  });
}
