import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { env } from '../config/env';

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

/**
 * Native Google Sign-In flow. Returns the Google ID token, which the caller
 * exchanges with Supabase via signInWithIdToken({ provider: 'google' }).
 *
 * Nothing is faked: without a GOOGLE_WEB_CLIENT_ID (and the Android OAuth
 * client + SHA-1 in Google Cloud Console) this throws a clear error.
 */
export async function signInWithGoogle(): Promise<string> {
  if (!env.googleWebClientId) {
    throw new GoogleSignInNotConfiguredError();
  }

  GoogleSignin.configure({
    webClientId: env.googleWebClientId,
    offlineAccess: false,
  });

  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  const response = await GoogleSignin.signIn();
  if (isCancelledResponse(response)) {
    throw new GoogleSignInCancelledError();
  }

  const idToken = response.data.idToken;
  if (!idToken) {
    throw new Error('Google did not return an ID token. Please try again.');
  }
  return idToken;
}

/** Best-effort native sign-out; never throws (used alongside Supabase sign-out). */
export async function signOutFromGoogle(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Ignore: the Supabase session is the authority; a stale native
    // Google session is harmless.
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
  if (isErrorWithCode(error)) {
    if (error.code === statusCodes.SIGN_IN_CANCELLED) {
      return 'Google sign-in was cancelled.';
    }
    if (error.code === statusCodes.IN_PROGRESS) {
      return 'Google sign-in is already in progress.';
    }
    if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return 'Google Play services are not available on this device.';
    }
    // DEVELOPER_ERROR (code 10): the Android OAuth client for this
    // package name + SHA-1 is missing or mismatched in Google Cloud.
    if (error.code === '10' || /DEVELOPER_ERROR/i.test(error.message ?? '')) {
      return 'Google sign-in is not set up for this app yet. The Android OAuth client (package name + SHA-1) needs to be added in Google Cloud Console — see GOOGLE_SIGNIN_SETUP.md.';
    }
  }
  return null;
}
