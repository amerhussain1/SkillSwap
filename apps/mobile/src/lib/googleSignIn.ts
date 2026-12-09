// Google Sign-In — fix for RNGoogleSignin crash (2026-12-08).
// Issue: the old code imported '@react-native-google-signin/google-signin'
// at the top of this file. If the APK was built before that package was
// installed, the native 'RNGoogleSignin' TurboModule was not in the binary,
// so tapping "Continue with Google" crashed with:
//   Invariant Violation: TurboModuleRegistry.getEnforcing(...):
//   'RNGoogleSignin' could not be found.
// A Metro reload cannot fix this — native code only enters the app on a
// full rebuild (npm install, uninstall old app, gradlew clean,
// npx react-native run-android). This file now lazy-loads the native module
// inside a try/catch, so a stale build shows a clear rebuild message
// instead of crashing, and WelcomeScreen falls back to Supabase Google
// OAuth in the browser.
import { Linking } from 'react-native';
import { authRedirectUrl, env } from '../config/env';
import { debugLog, describeError } from './debugLog';
import { getSupabase } from './supabase';

export class GoogleSignInNotConfiguredError extends Error {
  constructor() {
    super(
      'Google sign-in is not configured. Add GOOGLE_WEB_CLIENT_ID to .env and complete the Android OAuth setup (see GOOGLE_SIGNIN_SETUP.md).',
    );
    this.name = 'GoogleSignInNotConfiguredError';
  }
}

export class GoogleSignInCancelledError extends Error {
  constructor() {
    super('Google sign-in was cancelled.');
    this.name = 'GoogleSignInCancelledError';
  }
}

export class GoogleSignInNativeMissingError extends Error {
  constructor() {
    super(
      'Google sign-in is not in this app build yet. The native RNGoogleSignin module was not linked into the installed APK. Rebuild the app: cd apps/mobile, run npm install, uninstall the old app from the phone/emulator, then run npx react-native run-android. Email sign-in still works.',
    );
    this.name = 'GoogleSignInNativeMissingError';
  }
}

type NativeGoogleSigninModule = {
  GoogleSignin: {
    configure: (options: { webClientId: string; offlineAccess: boolean }) => void;
    hasPlayServices: (options: {
      showPlayServicesUpdateDialog: boolean;
    }) => Promise<boolean>;
    signIn: () => Promise<{
      type?: string;
      data?: { idToken?: string | null };
    }>;
    signOut: () => Promise<unknown>;
  };
  isCancelledResponse: (response: unknown) => boolean;
  isErrorWithCode: (error: unknown) => boolean;
  statusCodes: {
    SIGN_IN_CANCELLED: string;
    IN_PROGRESS: string;
    PLAY_SERVICES_NOT_AVAILABLE: string;
  };
};

function isNativeMissingError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : String(error ?? '');
  return (
    /RNGoogleSignin/i.test(message) ||
    /TurboModuleRegistry/i.test(message) ||
    /could not be found/i.test(message)
  );
}

/**
 * Lazy-load the native Google Sign-In module. The old code imported it at
 * the top of this file, so a build without the native module crashed with
 * "TurboModuleRegistry.getEnforcing(...): 'RNGoogleSignin' could not be
 * found" as soon as anything touched Google sign-in. Loading it here,
 * inside a try/catch, turns that crash into a clear, actionable error.
 */
function loadNativeGoogleSignin(): NativeGoogleSigninModule {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-google-signin/google-signin') as NativeGoogleSigninModule;
    if (!mod?.GoogleSignin) throw new GoogleSignInNativeMissingError();
    return mod;
  } catch (error) {
    if (error instanceof GoogleSignInNativeMissingError) throw error;
    if (isNativeMissingError(error)) {
      throw new GoogleSignInNativeMissingError();
    }
    throw error;
  }
}

/**
 * Native Google Sign-In flow. Returns the Google ID token, which the caller
 * exchanges with Supabase via signInWithIdToken({ provider: 'google' }).
 *
 * Nothing is faked: without a GOOGLE_WEB_CLIENT_ID (and the Android OAuth
 * client + SHA-1 in Google Cloud Console) this throws a clear error.
 * If the native module is not in the installed APK, this throws
 * GoogleSignInNativeMissingError instead of crashing the app.
 */
export async function signInWithGoogle(): Promise<string> {
  if (!env.googleWebClientId) {
    debugLog('google', 'aborted: GOOGLE_WEB_CLIENT_ID is missing from .env');
    throw new GoogleSignInNotConfiguredError();
  }

  const { GoogleSignin, isCancelledResponse } = loadNativeGoogleSignin();

  try {
    debugLog('google', 'configuring with webClientId prefix (not printed)', {
      clientIdLength: env.googleWebClientId.length,
      endsWithContextDomain: env.googleWebClientId.endsWith(
        '.apps.googleusercontent.com',
      ),
    });
    GoogleSignin.configure({
      webClientId: env.googleWebClientId,
      offlineAccess: false,
    });

    debugLog('google', 'checking Google Play services availability…');
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    debugLog('google', 'Play services OK — opening account picker…');

    const response = await GoogleSignin.signIn();
    debugLog('google', 'signIn response received', {
      type: response?.type,
      hasIdToken: Boolean(response?.data?.idToken),
    });
    if (isCancelledResponse(response)) {
      debugLog('google', 'user cancelled the account picker');
      throw new GoogleSignInCancelledError();
    }

    const idToken = response.data?.idToken;
    if (!idToken) {
      debugLog('google', 'response had no idToken', response?.data);
      throw new Error('Google did not return an ID token. Please try again.');
    }
    // Never log the token itself — first/last few chars only.
    debugLog('google', 'native sign-in OK', {
      tokenPreview: `${idToken.slice(0, 10)}…${idToken.slice(-6)}`,
      tokenLength: idToken.length,
    });
    return idToken;
  } catch (error) {
    debugLog('google', 'native sign-in failed:', describeError(error), {
      code: (error as { code?: unknown })?.code,
    });
    if (error instanceof GoogleSignInCancelledError) throw error;
    if (isNativeMissingError(error)) {
      throw new GoogleSignInNativeMissingError();
    }
    throw error;
  }
}

/**
 * Browser fallback for Google sign-in, used when the native module is not
 * in the installed build. Supabase opens Google in the browser and returns
 * to the app via the skillswap://auth/callback deep link, which AuthContext
 * already handles. Requires the Google provider to be enabled in Supabase.
 */
export async function signInWithGoogleViaBrowser(): Promise<void> {
  debugLog('google', 'starting browser OAuth fallback', {
    redirectTo: authRedirectUrl,
    supabaseUrl: env.supabaseUrl,
  });
  const { data, error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: authRedirectUrl, skipBrowserRedirect: false },
  });
  if (error) {
    debugLog('google', 'browser OAuth failed:', describeError(error));
    throw error;
  }
  if (!data?.url) {
    debugLog('google', 'browser OAuth returned no url');
    throw new Error('Google sign-in did not return a sign-in page.');
  }
  debugLog('google', 'opening Google OAuth page in browser…');
  await Linking.openURL(data.url);
}

/** Best-effort native sign-out; never throws (used alongside Supabase sign-out). */
export async function signOutFromGoogle(): Promise<void> {
  try {
    const { GoogleSignin } = loadNativeGoogleSignin();
    await GoogleSignin.signOut();
  } catch {
    // Ignore: the Supabase session is the authority; a stale native
    // Google session is harmless, and a missing native module is not
    // an error here.
  }
}

/**
 * Maps Google Sign-In failures to user-facing messages. Returns null for
 * errors that are not recognisably Google errors so callers can fall back
 * to the generic error mapping.
 */
export function googleErrorToMessage(error: unknown): string | null {
  if (error instanceof GoogleSignInNotConfiguredError) return error.message;
  if (error instanceof GoogleSignInCancelledError) return error.message;
  if (error instanceof GoogleSignInNativeMissingError) return error.message;
  if (isNativeMissingError(error)) {
    return new GoogleSignInNativeMissingError().message;
  }
  if (error && typeof error === 'object') {
    const code = (error as { code?: unknown }).code;
    const message =
      error instanceof Error ? error.message : String(error ?? '');
    if (code === 'SIGN_IN_CANCELLED') {
      return 'Google sign-in was cancelled.';
    }
    if (code === 'IN_PROGRESS') {
      return 'Google sign-in is already in progress.';
    }
    if (code === 'PLAY_SERVICES_NOT_AVAILABLE') {
      return 'Google Play services are not available on this device.';
    }
    // DEVELOPER_ERROR (code 10): the Android OAuth client for this
    // package name + SHA-1 is missing or mismatched in Google Cloud.
    if (code === '10' || /DEVELOPER_ERROR/i.test(message)) {
      return 'Google sign-in is not set up for this app yet. The Android OAuth client (package name + SHA-1) needs to be added in Google Cloud Console — see GOOGLE_SIGNIN_SETUP.md.';
    }
    // Best-effort: use the library's own helper when it is available.
    try {
      const { isErrorWithCode, statusCodes } = loadNativeGoogleSignin();
      if (isErrorWithCode(error)) {
        if (code === statusCodes.SIGN_IN_CANCELLED) {
          return 'Google sign-in was cancelled.';
        }
        if (code === statusCodes.IN_PROGRESS) {
          return 'Google sign-in is already in progress.';
        }
        if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          return 'Google Play services are not available on this device.';
        }
      }
    } catch {
      // Native module missing: the checks above already covered it.
    }
  }
  return null;
}
