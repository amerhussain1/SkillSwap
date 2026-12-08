import { useQuery } from '@tanstack/react-query';
import type { ProficiencyLevel, Skill, SkillType } from '@skillswap/shared';
import { getSupabase } from '../lib/supabase';

export interface UserSkillWithSkill {
  id: string;
  user_id: string;
  skill_id: string;
  skill_type: SkillType;
  proficiency_level: ProficiencyLevel;
  description: string | null;
  skill: Skill | null;
}

export function useSkillsCatalogue() {
  return useQuery({
    queryKey: ['skills-catalogue'],
    queryFn: async (): Promise<Skill[]> => {
      const { data, error } = await getSupabase()
        .from('skills')
        .select('*')
        .order('category')
        .order('name');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

export function useUserSkills(userId: string | null) {
  return useQuery({
    queryKey: ['user-skills', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<UserSkillWithSkill[]> => {
      const { data, error } = await getSupabase()
        .from('user_skills')
        .select('*, skill:skills(*)')
        .eq('user_id', userId!)
        .order('created_at');
      if (error) throw error;
      return (data ?? []) as unknown as UserSkillWithSkill[];
    },
  });
}
