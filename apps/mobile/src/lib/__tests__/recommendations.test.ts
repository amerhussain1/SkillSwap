import { fetchRecommendations } from '../recommendations';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@skillswap/shared';

/** Minimal thenable query-builder stub for the two tables the fallback reads. */
function chainable(result: unknown): unknown {
  const stub: Record<string, unknown> = {};
  for (const method of ['select', 'neq', 'limit', 'in', 'eq', 'or', 'order']) {
    stub[method] = () => stub;
  }
  stub.then = (resolve: (value: unknown) => void) =>
    Promise.resolve(result).then(resolve);
  return stub;
}

function fakeClient(
  profiles: unknown[],
  assignments: unknown[],
  functionsResult?: unknown,
): SupabaseClient<Database> {
  return {
    functions: {
      invoke: async () => {
        if (functionsResult === undefined)
          throw new Error('Function not found');
        return functionsResult as never;
      },
    },
    from: (table: string) => {
      if (table === 'public_profiles')
        return chainable({ data: profiles, error: null });
      if (table === 'user_skills')
        return chainable({ data: assignments, error: null });
      throw new Error(`unexpected table ${table}`);
    },
  } as unknown as SupabaseClient<Database>;
}

const caller = {
  id: '11111111-1111-4111-8111-111111111111',
  teaches: [
    {
      name: 'Python',
      category: 'Technology',
      proficiency_level: 'advanced' as const,
    },
  ],
  learns: [
    {
      name: 'Guitar',
      category: 'Music',
      proficiency_level: 'beginner' as const,
    },
  ],
  preferred_language: 'English',
  learning_mode: 'either' as const,
};

const profiles = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    username: 'ana',
    display_name: 'Ana',
    bio: 'Guitar teacher',
    avatar_url: null,
    preferred_language: 'English',
    learning_mode: 'either',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    average_rating: 4.5,
    review_count: 2,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    username: 'ben',
    display_name: 'Ben',
    bio: null,
    avatar_url: null,
    preferred_language: 'English',
    learning_mode: 'either',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    average_rating: null,
    review_count: 0,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    username: 'cat',
    display_name: 'Cat',
    bio: null,
    avatar_url: null,
    preferred_language: 'English',
    learning_mode: 'either',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    average_rating: null,
    review_count: 0,
  },
];

const assignments = [
  {
    user_id: '22222222-2222-4222-8222-222222222222',
    skill_type: 'teach',
    proficiency_level: 'expert',
    skill: { id: 's1', name: 'Guitar', category: 'Music' },
  },
  {
    user_id: '22222222-2222-4222-8222-222222222222',
    skill_type: 'learn',
    proficiency_level: 'beginner',
    skill: { id: 's2', name: 'Python', category: 'Technology' },
  },
  {
    user_id: '33333333-3333-4333-8333-333333333333',
    skill_type: 'teach',
    proficiency_level: 'intermediate',
    skill: { id: 's1', name: 'Guitar', category: 'Music' },
  },
  {
    user_id: '33333333-3333-4333-8333-333333333333',
    skill_type: 'learn',
    proficiency_level: 'beginner',
    skill: { id: 's3', name: 'Cooking', category: 'Cooking' },
  },
  {
    user_id: '44444444-4444-4444-8444-444444444444',
    skill_type: 'teach',
    proficiency_level: 'intermediate',
    skill: { id: 's3', name: 'Cooking', category: 'Cooking' },
  },
  {
    user_id: '44444444-4444-4444-8444-444444444444',
    skill_type: 'learn',
    proficiency_level: 'beginner',
    skill: { id: 's4', name: 'Piano', category: 'Music' },
  },
];

describe('fetchRecommendations', () => {
  it('falls back to deterministic ranking when the Edge Function is unavailable', async () => {
    const result = await fetchRecommendations(
      fakeClient(profiles, assignments),
      caller,
      12,
    );
    expect(result.source).toBe('fallback');
    const ids = result.matches.map(match => match.candidate_id);
    // A is fully complementary (both directions); B is one-way; C has no overlap.
    expect(ids).toEqual([
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
    ]);
    expect(result.matches[0].score).toBeGreaterThan(result.matches[1].score);
    expect(result.matches[0].reason).toMatch(/Guitar/);
    expect(result.matches[0].profile.display_name).toBe('Ana');
  });

  it('uses the Edge Function response when it is valid', async () => {
    const aiResponse = {
      data: {
        matches: [
          {
            candidate_id: '22222222-2222-4222-8222-222222222222',
            score: 92,
            reason: 'Teaches Guitar, which you want to learn.',
            matched_skills: ['Guitar'],
            profile: {
              id: '22222222-2222-4222-8222-222222222222',
              username: 'ana',
              display_name: 'Ana',
              bio: null,
              avatar_url: null,
              preferred_language: 'English',
              learning_mode: 'either',
              created_at: new Date().toISOString(),
            },
            teach_skills: [{ name: 'Guitar', type: 'teach' }],
            learn_skills: [],
            rating: null,
          },
        ],
        source: 'ai',
        generated_at: new Date().toISOString(),
      },
      error: null,
    };
    const result = await fetchRecommendations(
      fakeClient(profiles, assignments, aiResponse),
      caller,
      12,
    );
    expect(result.source).toBe('ai');
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0].score).toBe(92);
  });

  it('falls back when the Edge Function returns invalid data', async () => {
    const badResponse = { data: { matches: 'not-an-array' }, error: null };
    const result = await fetchRecommendations(
      fakeClient(profiles, assignments, badResponse),
      caller,
      12,
    );
    expect(result.source).toBe('fallback');
    expect(result.matches.map(match => match.candidate_id)).toEqual([
      '22222222-2222-4222-8222-222222222222',
      '33333333-3333-4333-8333-333333333333',
    ]);
  });
});
