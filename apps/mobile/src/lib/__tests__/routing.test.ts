import { decideRoute } from '../routing';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@skillswap/shared';

const session = { user: { id: 'user-1' } } as unknown as Session;
const onboardedProfile = { onboarded: true } as Profile;
const pendingProfile = { onboarded: false } as Profile;

describe('decideRoute', () => {
  it('shows the setup screen when Supabase is not configured', () => {
    expect(decideRoute(session, onboardedProfile, false, false)).toBe(
      'no-config',
    );
    expect(decideRoute(null, null, false, false)).toBe('no-config');
  });

  it('routes signed-out users to auth', () => {
    expect(decideRoute(null, null, false, true)).toBe('auth');
  });

  it('routes signed-in users without a completed profile to onboarding', () => {
    expect(decideRoute(session, null, false, true)).toBe('onboarding');
    expect(decideRoute(session, pendingProfile, false, true)).toBe(
      'onboarding',
    );
  });

  it('routes signed-in users whose profile failed to load to onboarding', () => {
    expect(decideRoute(session, null, true, true)).toBe('onboarding');
  });

  it('routes onboarded users to the main tabs', () => {
    expect(decideRoute(session, onboardedProfile, false, true)).toBe('main');
  });
});
