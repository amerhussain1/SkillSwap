# Google Sign-In setup for SkillSwap (Android)

## What is already done in code

- `@react-native-google-signin/google-signin` **16.2.0** is installed
  (`apps/mobile/package.json`).
- The app uses the native ID-token flow in
  `apps/mobile/src/lib/googleSignIn.ts`:
  `GoogleSignin.configure({ webClientId })` → `hasPlayServices()` →
  `signIn()` → `supabase.auth.signInWithIdToken({ provider: 'google', token })`.
- The button on the Welcome screen is disabled with an in-app explanation
  when `GOOGLE_WEB_CLIENT_ID` is missing, and every failure is mapped to a
  plain message (see `googleErrorToMessage`).
- No client secret is in the app, and none is needed there. Nothing about
  this flow is faked: without the steps below, sign-in fails with a clear
  error instead of pretending to work.

## Manual steps still needed (owner)

### 1. Web OAuth client ID

In the SkillSwap repo root `.env` (never commit it):

```text
GOOGLE_WEB_CLIENT_ID=<your Google Web application client ID>
```

This is a public client ID, safe to ship in the app bundle. Get it from
Google Cloud Console → APIs & Services → Credentials → the **Web
application** OAuth client for this project. (If that client does not
exist yet, create it.)

### 2. Supabase Google provider

Supabase Dashboard → Authentication → Providers → Google:

- Enable the provider.
- Client ID: the same Web application client ID as above.
- Client Secret: the matching Web client secret — enter it **only in the
  Supabase dashboard**, never in the app or the repo.

The project reportedly already has the provider enabled; verify the
Client ID/Secret match the current Web client.

### 3. Android OAuth client (this is the step most people miss)

Google Cloud Console → APIs & Services → Credentials → Create Credentials
→ OAuth client ID → **Android**:

- Package name: `com.skillswap.mobile`
- SHA-1 certificate fingerprint: the fingerprint of the key the app is
  signed with.

Without this Android client, native sign-in fails with
`DEVELOPER_ERROR` (code 10) even when the Web client ID is correct,
because Google Play Services checks the calling app's package + SHA-1.

Get the fingerprints on a machine with Java installed:

```powershell
# Debug keystore (ships in android/app/debug.keystore)
keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android
```

Use the SHA-1 line. For a release build, use the SHA-1 of the release
keystore instead (and add a second Android client for it if both builds
are used).

### 4. OAuth consent screen

Google Cloud Console → APIs & Services → OAuth consent screen:

- Fill in the app name and support email.
- While the app is in **Testing** publishing status, add each Google
  account that will sign in as a test user, or publish the app.
- Scopes: the default `email`, `profile`, `openid` are enough.

### 5. Rebuild the app

The Google Sign-In library has native code, so a JS-only reload is not
enough after install. If you see
`TurboModuleRegistry.getEnforcing(...): 'RNGoogleSignin' could not be found`,
the APK on your phone/emulator was built **before** this library was
installed. Metro reload cannot add native code — you must rebuild:

```powershell
cd apps/mobile
npm install
# Uninstall the old app from the phone/emulator first, or the old
# native binary stays in place.
cd android
.\gradlew.bat clean
# IMPORTANT: the Gradle autolinking cache is NOT removed by `clean`.
# If `PackageList.java` still lacks RNGoogleSigninPackage after a clean
# rebuild, delete the settings-level cache so autolinking re-runs the
# config command:
Remove-Item -Recurse -Force android\build\generated\autolinking
cd ..
npx react-native run-android
```

If the native module is still missing after a clean rebuild, the app no
longer crashes: tapping "Continue with Google" now falls back to Google
sign-in in the browser (Supabase OAuth, returning via the
`skillswap://auth/callback` deep link).

### 6. Test

1. Open the app → Welcome → **Continue with Google**.
2. Pick a Google account. On success you land on onboarding (first time)
   or the Home tab.
3. If you see "Google sign-in is not set up for this app yet", the
   Android OAuth client (step 3) is missing or its SHA-1 does not match
   the signing key — that is the cause in almost every case.

## Notes

- No `google-services.json` is needed for this flow; the Web client ID
  drives the ID token, and the Android OAuth client authorises the app.
- `ANDROID_GOOGLE_CLIENT_ID` in `.env` is reserved for future use; the
  current flow does not read it.
- Sign-out signs out of both Supabase and the native Google session
  (`signOutFromGoogle` in `src/lib/googleSignIn.ts`).
