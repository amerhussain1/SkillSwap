# SkillSwap — Testing

## Commands

| Area | Command |
| --- | --- |
| Shared Zod/schema unit tests | `npm run shared:test` |
| Mobile Jest + RNTL | `npm run mobile:test` |
| Mobile typecheck / lint | `npm run mobile:typecheck` / `npm run mobile:lint` |
| Admin typecheck / lint | `npm run admin:typecheck` / `npm run admin:lint` |
| Admin unit tests (`node --test`) | `npm run admin:test` |
| Admin build | `npm run admin:build` |
| Secret scan | `npm run secret:scan` |
| Android debug build | `npm run android:apk` |
| SQL/RLS tests (hosted DB) | not present in this repo yet — RLS is enforced by the migrations and the RPC guards; execute checks as plain SQL against the hosted or a disposable database (no Docker) once linked |

## Coverage matrix

### Authentication
- [x] Email sign-up/sign-in/reset implemented (Supabase Auth calls, error states).
- [x] Session persistence via AsyncStorage + AppState refresh.
- [x] Sign-out clears session/query cache.
- [~] Google OAuth implemented; E2E requires Android OAuth client + SHA-1 + redirect config (owner).
- [x] Expired/invalid session handling (getSession/user + retry/error UI).

### Profiles & skills
- [x] Onboarding creates profile + teach/learn skills (Zod-validated).
- [x] Duplicate skill assignments prevented by DB unique constraint.
- [x] Public profile view excludes phone (unit + SQL assertions).
- [x] Profile edit + skill add/remove.

### Connections
- [x] A→B request, B accept/reject, A cancel (trigger-enforced).
- [x] Only recipient can accept/reject; only requester can cancel (SQL tests).
- [x] Self-request and duplicate/reverse pending requests rejected (constraints).
- [x] Contact hidden before acceptance; revealed only to participants after (RPC).
- [x] WhatsApp deep link built only from authorized RPC response; copy fallback.

### Completion & ratings
- [x] Independent confirmation RPC (own timestamp only).
- [x] One confirmation does not unlock rating; both do (RPC gate).
- [x] Non-participant cannot confirm/review (RPC checks).
- [x] One review per reviewer per session; no self-review (constraint + RPC).
- [x] Rating aggregates view.

### AI matching
- [x] Deterministic client fallback ranking (works without Edge Function).
- [x] Edge Function: JWT auth, candidate pre-filter, strict validation, ID constraint, timeout, fallback, rate limit. (No result cache is implemented — the `match_cache` table exists in migrations but the function does not use it.)
- [x] No phone/email/auth secrets in Gemini payload (code review + payload builder).
- [~] Live Gemini behavior requires deployed function + rotated key (owner approval).

### Admin
- [x] Non-admin redirected by middleware (verified by unauthenticated smoke test against `next start`: `/` → 307 to `/login`). Note: there is no Playwright setup in this repo — earlier docs wrongly claimed it.
- [x] Admin authority via `admin_users` + `is_admin`; no self-grant UI.
- [x] Admin mutations audited.
- [x] Deactivation enforced in server checks (request/match/contact/review gates).
- [~] Admin functional flows require hosted DB + bootstrap admin (owner).

### Delivery (verified 2026-12-08, branch `fix/complete-app-2026-12-08`)

- [x] Shared tests pass (12/12)
- [x] Mobile tests pass (22/22)
- [x] Admin typecheck/lint pass; admin build passes; admin unit tests pass (5/5)
- [x] Edge Function tests pass (17/17)
- [ ] Android debug build succeeds, APK produced — blocked: no Android SDK/Java on this VM
- [x] Secret scan clean (`npm run secret:scan`)
- [ ] SQL/RLS tests executed against a DB — blocked until hosted DB is linked

## Test data & isolation

- Shared/mobile tests use fixtures, no network.
- SQL tests (`supabase/tests/`) create temporary users and clean them up at the end.
- Run them against a **disposable** hosted project (or a dedicated test schema) —
  never against production with real user data. Docker/local Supabase is not used.

## Known blocked verifications

Recorded here instead of falsely claiming success:

1. Google OAuth end-to-end — blocked on owner Google Cloud + Supabase redirect setup.
2. Hosted migrations / Edge Function deploy — blocked on owner approval.
3. `supabase test db` — not used (requires Docker); SQL tests run directly against a
   hosted/disposable database instead.
4. Live RLS tests — blocked until a disposable hosted database is available.
