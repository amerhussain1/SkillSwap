# SkillSwap — Setup & Operations

This repo is a **monorepo of independent npm projects** (no workspace hoisting) to
keep React Native native builds reliable:

```
apps/mobile    React Native CLI 0.81.5 (Android)
apps/admin     Next.js 16.5.1 admin dashboard
packages/shared  TypeScript domain types/Zod schemas (compiled to dist)
supabase/      config, migrations, Edge Functions, seeds, tests
```

## 0. Prerequisites

- Node.js ≥ 20.19.4 (tested 20.20.2 originally, 24.22.1 on 2026-12-08), npm 10+
- Java 17 (JDK) and Android SDK (platform 36, build-tools 36, NDK, platform-tools)
  — required on the machine that builds/runs Android. **Note: the VM used for
  the 2026-12-08 build has no Java and no Android SDK**, so `run-android` and
  the APK build could not be verified there; use a machine with the SDK for those.
- `ANDROID_HOME` set (e.g. `C:\Users\<you>\AppData\Local\Android\Sdk`)
- Supabase CLI 3.5+ (`supabase --version`)
- A reachable hosted Supabase project (`vvfemucrcnixcuflmubo`) — this project
  talks to the managed Postgres directly; **Docker is not required**.
- An Android emulator/device.

## 1. Environment file

Create `.env` at the **repo root** from the template:

```powershell
Copy-Item .env.example .env
```

Fill these values (never commit `.env`):

| Variable | Description |
| --- | --- |
| `SUPABASE_URL` | `https://vvfemucrcnixcuflmubo.supabase.co` |
| `SUPABASE_ANON_KEY` | Legacy anon JWT **or** set `SUPABASE_PUBLISHABLE_KEY` |
| `GOOGLE_WEB_CLIENT_ID` | Google OAuth **Web** client ID |
| `ANDROID_GOOGLE_CLIENT_ID` | Google OAuth **Android** client ID (for native sign-in) |
| `GEMINI_API_KEY` | Rotated Gemini key — server-only (Supabase secret) |
| `GEMINI_MODEL` | e.g. `gemini-2.0-flash` |

The mobile app reads the root `.env` via `react-native-dotenv` (path `../../.env`).
The admin app reads its own `apps/admin/.env.local` (copy from
`apps/admin/.env.example`) and exposes **only** `NEXT_PUBLIC_*` values — it does
not read the root `.env`. For Vercel, set the two `NEXT_PUBLIC_*` vars in the project
settings instead.

> The Gemini key must be set as a Supabase secret — a local `.env` does not deploy to
> Edge Functions:
> ```powershell
> supabase secrets set GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.0-flash --project-ref vvfemucrcnixcuflmubo
> ```

## 2. Install dependencies

```powershell
npm install
npm --prefix packages/shared install
npm --prefix apps/mobile install
npm --prefix apps/admin install
npm run shared:build
```

## 3. Supabase (hosted project `vvfemucrcnixcuflmubo`)

### 3.1 Read-only inspection (safe)

```powershell
supabase login                 # opens browser; token stored by CLI
supabase link --project-ref vvfemucrcnixcuflmubo
supabase migration list --linked
supabase db pull --linked      # capture any pre-existing remote schema (read-only)
supabase projects list
```

**Do not** run `supabase db reset` against the remote project. This repo never
deletes or truncates remote data.

### 3.2 Apply migrations (requires explicit owner approval)

Preview first (safe, no changes):

```powershell
supabase db push --linked --dry-run
```

If the diff is acceptable, the owner approves and you run:

```powershell
supabase db push --linked
```

Rollback strategy: migrations are additive; the DB should be backed up/snapshotted
from the Supabase dashboard before applying. Review the dry-run output. Do not
auto-pass `--yes`.

### 3.3 Generate TypeScript types (after schema is applied)

```powershell
supabase gen types typescript --linked > packages/shared/src/database.generated.ts
npm run shared:build
```

A hand-maintained `database.types.ts` matching the migrations is included so the
apps compile before linking. Regenerate to replace it once the hosted schema is live.

### 3.4 Direct database access (no Docker)

This project intentionally avoids the Docker-based local Supabase stack and works
against the hosted Postgres directly.

```powershell
# Connect with psql using the connection string from
# Supabase Dashboard -> Project Settings -> Database (never commit it).
$env:PGPASSWORD = "<db-password>"
psql "host=<host> port=5432 dbname=postgres user=postgres sslmode=require"

# Or run the CLI entirely over the network (no containers):
supabase link --project-ref vvfemucrcnixcuflmubo
supabase db push --linked --dry-run   # preview
supabase db push --linked             # apply after approval
```

RLS/SQL checks are run as plain SQL against the hosted (or a disposable) database;
see `TESTING.md`. `supabase start`, `supabase db reset` and `supabase test db` are
intentionally **not** used because they require Docker.

## 4. Google OAuth setup

1. Google Cloud Console → APIs & Services → Credentials.
2. Create/confirm **OAuth consent screen** (add test users while in testing mode).
3. **Web client** → `GOOGLE_WEB_CLIENT_ID` (Supabase provider config).
4. **Android client**:
   - Package name: `com.skillswap.mobile`
   - SHA-1: debug keystore fingerprint (and release fingerprint later).
   - Get the debug SHA-1:
     ```powershell
     keytool -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
     ```
5. Supabase Dashboard → Authentication → Providers → Google: enable, set Web
   client ID/secret. Add redirect URLs:
   - `skillswap://auth/callback` (mobile deep link)
   - `http://localhost:3000/auth/callback` (admin, if using OAuth there)
   - Supabase callback: `https://vvfemucrcnixcuflmubo.supabase.co/auth/v1/callback`
6. Supabase → Authentication → URL Configuration: site URL and additional redirects.
7. The mobile app uses Google Sign-In to obtain an ID token, then
   `supabase.auth.signInWithIdToken({ provider: 'google', token, nonce })`. The
   Android OAuth client **must** exist with the correct package + SHA-1, otherwise
   Google sign-in fails (email/password still works).

## 5. Edge Function deploy (requires explicit owner approval)

```powershell
supabase functions deploy recommend-matches --project-ref vvfemucrcnixcuflmubo
```

Then set the secret (section 1). The function must never receive phone numbers,
emails, or auth secrets. Free-tier Gemini quotas apply — usage is documented in
`ARCHITECTURE.md`.

## 6. Admin bootstrap

1. Sign in to the mobile app (or admin login) once with the owner account.
2. In the Supabase SQL editor, promote that user:
   ```sql
   insert into public.admin_users (user_id, note)
   select id, 'initial owner admin'
   from auth.users
   where email = 'OWNER_EMAIL_HERE'
   on conflict (user_id) do nothing;
   ```
3. Sign in at the admin dashboard (`/login`). Non-admins are redirected to
   `/unauthorized`.

There is no self-service admin grant.

## 7. Run the apps

### Mobile (Android)

```powershell
# terminal 1
npm run mobile:start -- --reset-cache

# terminal 2 (emulator running)
npm run mobile:android
```

Or from `apps/mobile`: `npm run android`.

### Admin dashboard

```powershell
npm run admin:dev
# http://localhost:3000
```

## 8. Build the Android APK

Debug APK (unsigned debug keystore, installable for testing):

```powershell
cd apps\mobile\android
.\gradlew.bat assembleDebug
# output: apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

Root convenience script:

```powershell
npm run android:apk
```

Release builds require an owner-supplied keystore (`android/gradle.properties` +
`keystore.properties`, both git-ignored). **Never** invent or commit a release
keystore. See `apps/mobile/android/README-RELEASE.md` once generated.

## 9. Tests

```powershell
npm run shared:test
npm run mobile:test
npm run mobile:typecheck
npm run admin:typecheck
npm run admin:lint
npm run admin:test        # node --test unit tests (no Playwright in this repo)
npm run secret:scan
```

Details and current pass/blocked status: `TESTING.md`.

## 10. Deployment notes

- Admin: deploy `apps/admin` to Vercel; set `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`. No service-role key needed.
- Mobile: distribute the APK/AAB from a signed release build. Google Play requires
  an AAB and a Play App Signing SHA-1 registered in Google Cloud.
- Do not claim production readiness until the hosted migrations, Edge Function,
  Google OAuth, and RLS tests have all been executed and verified.
