import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Linking } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@skillswap/shared';
import { authRedirectUrl } from '../../config/env';
import { getSupabase, isSupabaseConfigured } from '../../lib/supabase';
import { signOutFromGoogle } from '../../lib/googleSignIn';
import type { AppRoute } from '../../lib/routing';

interface AuthContextValue {
  status: AppRoute;
  session: Session | null;
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  profileError: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMyProfile(): Promise<Profile> {
  const { data, error } = await getSupabase().rpc('get_my_profile');
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('Profile not found.');
  return row as Profile;
}

/**
 * Handles the password-reset deep link (skillswap://auth/callback?code=...
 * for PKCE, or #access_token=... for the implicit flow). Failures are
 * ignored here — the user can still sign in manually with the new password.
 */
async function handleAuthUrl(url: string): Promise<void> {
  if (!url.startsWith(authRedirectUrl)) return;
  try {
    const client = getSupabase();
    // Parse the query string by hand: the RN URL polyfill types do not
    // expose URLSearchParams.get().
    const queryString = url.split('?')[1]?.split('#')[0] ?? '';
    const query = new Map(
      queryString
        .split('&')
        .filter(Boolean)
        .map(pair => {
          const [key, value = ''] = pair.split('=');
          return [decodeURIComponent(key), decodeURIComponent(value)] as const;
        }),
    );
    const code = query.get('code');
    if (code) {
      await client.auth.exchangeCodeForSession(code);
      return;
    }
    const hash = url.split('#')[1];
    if (hash) {
      // Minimal query parsing: the RN URLSearchParams polyfill types do
      // not expose .get(), so parse the fragment by hand.
      const params = new Map(
        hash.split('&').map(pair => {
          const [key, value = ''] = pair.split('=');
          return [decodeURIComponent(key), decodeURIComponent(value)] as const;
        }),
      );
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      if (accessToken && refreshToken) {
        await client.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
      }
    }
  } catch {
    // Ignore: manual sign-in remains available.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AppRoute>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState(false);

  const loadProfile = useCallback(async (activeSession: Session | null) => {
    if (!activeSession) {
      setProfile(null);
      setProfileError(false);
      setStatus('auth');
      return;
    }
    try {
      const row = await fetchMyProfile();
      setProfile(row);
      setProfileError(false);
      setStatus(row.onboarded ? 'main' : 'onboarding');
    } catch {
      // A signed-in user without a readable profile cannot use the app
      // yet; send them to onboarding, which surfaces the real error.
      setProfile(null);
      setProfileError(true);
      setStatus('onboarding');
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setStatus('no-config');
      return;
    }
    let active = true;
    const client = getSupabase();
    client.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session);
        loadProfile(data.session);
      })
      .catch(() => {
        if (active) setStatus('auth');
      });
    const { data: listener } = client.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        setSession(nextSession);
        loadProfile(nextSession);
      },
    );
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleAuthUrl(url);
    });
    Linking.getInitialURL().then(url => {
      if (url) {
        handleAuthUrl(url);
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
      subscription.remove();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    try {
      const row = await fetchMyProfile();
      setProfile(row);
      setProfileError(false);
      setStatus(row.onboarded ? 'main' : 'onboarding');
    } catch {
      setProfileError(true);
    }
  }, [session]);

  const signOut = useCallback(async () => {
    try {
      await getSupabase().auth.signOut();
    } finally {
      await signOutFromGoogle();
      setSession(null);
      setProfile(null);
      setStatus('auth');
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      userId: session?.user?.id ?? null,
      email: session?.user?.email ?? null,
      profile,
      profileError,
      refreshProfile,
      signOut,
    }),
    [status, session, profile, profileError, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
