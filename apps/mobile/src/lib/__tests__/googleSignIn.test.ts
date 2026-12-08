import {
  GoogleSignInCancelledError,
  GoogleSignInNativeMissingError,
  GoogleSignInNotConfiguredError,
  googleErrorToMessage,
} from '../googleSignIn';

describe('googleErrorToMessage', () => {
  it('returns the setup message when Google is not configured', () => {
    const message = googleErrorToMessage(new GoogleSignInNotConfiguredError());
    expect(message).toMatch(/GOOGLE_WEB_CLIENT_ID/);
  });

  it('returns the cancellation message for a cancelled sign-in', () => {
    expect(googleErrorToMessage(new GoogleSignInCancelledError())).toBe(
      'Google sign-in was cancelled.',
    );
    const cancelled = Object.assign(new Error('cancelled'), {
      code: 'SIGN_IN_CANCELLED',
    });
    expect(googleErrorToMessage(cancelled)).toBe(
      'Google sign-in was cancelled.',
    );
  });

  it('explains a missing Android OAuth client for DEVELOPER_ERROR', () => {
    const error = Object.assign(new Error('DEVELOPER_ERROR'), { code: '10' });
    expect(googleErrorToMessage(error)).toMatch(/Android OAuth client/);
  });

  it('explains missing Play services', () => {
    const error = Object.assign(new Error('no play services'), {
      code: 'PLAY_SERVICES_NOT_AVAILABLE',
    });
    expect(googleErrorToMessage(error)).toMatch(/Google Play services/);
  });

  it('explains a missing native module as a rebuild, not a crash', () => {
    expect(googleErrorToMessage(new GoogleSignInNativeMissingError())).toMatch(
      /run-android/,
    );
    expect(
      googleErrorToMessage(
        new Error(
          "TurboModuleRegistry.getEnforcing(...): 'RNGoogleSignin' could not be found.",
        ),
      ),
    ).toMatch(/not in this app build/);
  });

  it('returns null for unrecognised errors so callers fall back', () => {
    expect(
      googleErrorToMessage(new Error('network request failed')),
    ).toBeNull();
    expect(googleErrorToMessage(null)).toBeNull();
  });
});
