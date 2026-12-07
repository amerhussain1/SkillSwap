import {
  ANDROID_GOOGLE_CLIENT_ID,
  APP_ENV,
  APP_SCHEME,
  GOOGLE_WEB_CLIENT_ID,
  SUPABASE_ANON_KEY,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from '@env';

const clean = (value: string | undefined): string => (value ?? '').trim();

export const env = Object.freeze({
  appEnv: clean(APP_ENV) || 'development',
  supabaseUrl: clean(SUPABASE_URL),
  supabaseAnonKey: clean(SUPABASE_ANON_KEY) || clean(SUPABASE_PUBLISHABLE_KEY),
  appScheme: clean(APP_SCHEME) || 'skillswap',
  googleWebClientId: clean(GOOGLE_WEB_CLIENT_ID),
  androidGoogleClientId: clean(ANDROID_GOOGLE_CLIENT_ID),
});

export const hasSupabaseConfig = Boolean(
  env.supabaseUrl.startsWith('https://') && env.supabaseAnonKey.length > 20,
);

export const authRedirectUrl = `${env.appScheme}://auth/callback`;
