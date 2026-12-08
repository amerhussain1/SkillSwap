# SkillSwap — Architecture

## 1. High-level

```
┌────────────────────────┐        ┌──────────────────────────┐
│  apps/mobile           │        │  apps/admin (Next.js)    │
│  React Native 0.81.5   │        │  Server Components +     │
│  TypeScript            │        │  route handlers          │
│  React Navigation      │        │  @supabase/ssr           │
└─────────┬──────────────┘        └────────────┬─────────────┘
          │ anon key + user JWT                │ anon key + user JWT (admin)
          ▼                                    ▼
┌─────────────────────────────────────────────────────────────┐
│                    Supabase (hosted)                        │
│  Auth (email/password, Google OAuth)                        │
│  Postgres + RLS + security-definer RPCs + triggers          │
│  Realtime (notifications)                                   │
│  Edge Function: recommend-matches → Google Gemini API       │
└─────────────────────────────────────────────────────────────┘
```

- Mobile and admin are independent npm projects (own lockfiles/node_modules) to keep React Native autolinking/gradle reliable.
- `packages/shared` is compiled to `dist` and consumed via `file:` dependency by both apps. It holds domain types, Zod schemas, constants, and shared helpers. No runtime secrets.
- Authorization is enforced **server-side** (Postgres RLS + `security definer` RPCs). UI checks are supplementary.
- The admin app requires **no service-role key**: admin reads go through RLS policies that call `is_admin(auth.uid())`; admin writes go through security-definer RPCs that verify admin and write audit logs.

## 2. Mobile architecture

- **RN CLI 0.81.5**, TypeScript strict.
- Navigation: `@react-navigation/native` with native stack + bottom tabs.
  - Auth stack: Welcome, SignIn, SignUp, ResetPassword.
  - Gate: `SessionProvider` restores session → fetch profile → if not onboarded, show Onboarding.
  - App tabs: Home (matches), Search, Requests, Connections, Profile/Dashboard.
  - Stack screens: MatchDetail, RequestDetail, ConnectionDetail, SessionDetail, ReviewForm, Notifications, Settings, EditProfile.
- State:
  - `@tanstack/react-query` for server state (profiles, skills, requests, connections, sessions, notifications, recommendations).
  - Light React Context for auth session, theme, and notification unread count. No broad global store.
- Forms: `react-hook-form` + `zod` resolver; Zod schemas shared with server validation where possible.
- Supabase client with AsyncStorage persistence + `react-native-url-polyfill`; auth state refreshed in AppState.
- Google: `@react-native-google-signin/google-signin` → ID token (+ nonce) → `supabase.auth.signInWithIdToken({ provider: 'google', token, nonce })`. Requires Android OAuth client with package `com.skillswap.mobile` + SHA-1 and Supabase's Google provider configured. Deep-link scheme `skillswap://` is registered for recovery/callback flows.
- Theming: custom design system (tokens + ThemeProvider) with light/dark/system; no NativeWind (avoids RN version coupling).
- Icons: `react-native-svg` with a small in-house icon set.
- WhatsApp: `Linking.openURL('https://wa.me/<digits>')` after the contact is fetched via RPC; fallback copies the number from `@react-native-clipboard/clipboard`.

## 3. Admin architecture

- **Next.js 15.5.29 App Router**, TypeScript, plain CSS (no Tailwind).
- `@supabase/ssr` browser + server clients; session cookie refresh in middleware.
- `middleware.ts` redirects unauthenticated users to `/login` and signed-in non-admins to `/login?error=not-admin`. Middleware uses `supabase.auth.getUser()` (never `getSession` alone) then calls the `am_i_admin()` RPC.
- Pages fetch data through the `admin_*` security-definer RPCs from the browser client (each RPC re-verifies admin status server-side); no direct table queries from the browser.
- Mutations (activate/deactivate) call `admin_set_user_active` from a client component; the RPC re-verifies `is_admin` and writes `admin_audit_logs`.
- No service-role key is shipped to or required by the browser.

## 4. Matching pipeline (`recommend-matches` Edge Function)

1. Verify caller JWT (`auth.getUser`).
2. Load caller profile + teach/learn skills; reject inactive/incomplete callers.
3. Deterministic pre-filter: candidate profiles that are active, not the caller, share a **complementary** skill relationship (candidate teaches a skill caller wants to learn, or candidate wants to learn a skill caller teaches). Fetch public fields only.
4. Cap candidate set (e.g. 40) and build a minimal payload: id, display name, short bio, languages, learning mode, skill names + proficiency. **Never** phone, email, or auth secrets.
5. Rate-limit in memory (max 10 calls/minute per user; per-isolate, lost on cold start — see the function's README). No result cache is implemented, and the `match_cache` / `ai_requests` tables are not used by the function.
6. Call Gemini (`generateContent`, `responseMimeType=application/json`, response schema) with timeout.
7. Validate output with Zod: IDs must be a subset of supplied candidates, score 0–100, reason length-capped, no duplicates. Discard invalid entries.
8. Re-check eligibility/active status server-side; join authoritative public profile data.
9. On any failure (no key, quota, invalid JSON, timeout) use deterministic fallback scoring (complementarity, category overlap, language match, profile completeness, freshness).
10. Return `{ matches, source: 'ai'|'fallback', generated_at }` (no caching).

Fairness: scores include a small deterministic rotation jitter keyed by user+day; ties broken by recency so the same top users do not always dominate.

## 5. Data flow highlights

- **Sign up** → trigger creates a minimal `profiles` row (`onboarded=false`).
- **Onboarding** updates profile fields + `user_skills`; sets `onboarded=true` when required data is present.
- **Send request** → row in `connection_requests` (`pending`) + notification to recipient.
- **Accept** → trigger creates `connections` + `learning_sessions` (`in_progress`), notifications to both, sets request accepted.
- **Contact** → only via RPC after accepted connection; returns the other participant's phone.
- **Confirm completion** → RPC sets caller's confirmation timestamp; when both set, status `completed` and both get `rating_available` notifications.
- **Review** → RPC validates mutual completion + participant + uniqueness; inserts review. `profile_ratings` view exposes aggregates publicly.
- **Notifications** → DB triggers insert safe rows; mobile subscribes to Realtime filtered by `user_id`.

## 6. Repository layout

```
apps/
  mobile/         React Native Android app (+ android/ gradle project)
  admin/          Next.js admin dashboard
packages/
  shared/         types, Zod schemas, constants, deterministic scoring helpers
supabase/
  config.toml
  migrations/     SQL migrations (source of truth)
  functions/
    recommend-matches/  Deno Edge Function (Gemini)
  seed.sql        local-only sample data
  tests/          SQL/RLS authorization tests
docs/             generated artifacts (optional)
scripts/          secret scan, maintenance scripts
```

## 7. Versions (pinned)

| Component | Version |
| --- | --- |
| Node (dev) | 20.20.2 |
| React Native | 0.81.5 |
| React | 19.1.x (RN 0.81) |
| Next.js | 16.5.1 |
| TypeScript | 5.x |
| @supabase/supabase-js | 2.120.x |
| @tanstack/react-query | 5.x |
| Zod | 3.25.x |
| Supabase CLI | 3.5.0 |
| Java (build) | 17 |
| Android compileSdk | 36 (template default; verified at build) |

Update this table if a dependency is adjusted for compatibility.

## 8. Non-goals (explicit)

No chat, calls, video, scheduling/calendar, countdowns, payments, marketplace/content hosting, or WhatsApp Business API. `wa.me` deep links only, after server authorization.
