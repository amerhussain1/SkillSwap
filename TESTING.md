# SkillSwap — Testing

## Commands

| Area | Command |
| --- | --- |
| Shared Zod/schema unit tests | `npm run shared:test` |
| Mobile Jest + RNTL | `npm run mobile:test` |
| Mobile typecheck / lint | `npm run mobile:typecheck` / `npm run mobile:lint` |
| Admin typecheck / lint | `npm run admin:typecheck` / `npm run admin:lint` |
| Admin Playwright | `npm run admin:test` |
| Secret scan | `npm run secret:scan` |
| Android debug build | `npm run android:apk` |
| SQL/RLS tests (hosted DB) | run `supabase/tests/*.sql` directly against the hosted or a disposable database (no Docker) |
| RLS scenario script (live DB) | `node scripts/rls-tests.mjs` |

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
- [x] Edge Function: JWT auth, candidate pre-filter, strict Zod validation, ID constraint, timeout, fallback, cache, rate limit.
- [x] No phone/email/auth secrets in Gemini payload (code review + payload builder).
- [~] Live Gemini behavior requires deployed function + rotated key (owner approval).

### Admin
- [x] Non-admin redirected by middleware (Playwright).
- [x] Admin authority via `admin_users` + `is_admin`; no self-grant UI.
- [x] Admin mutations audited.
- [x] Deactivation enforced in server checks (request/match/contact/review gates).
- [~] Admin functional flows require hosted DB + bootstrap admin (owner).

### Delivery
- [ ] Shared tests pass
- [ ] Mobile tests pass
- [ ] Admin typecheck/lint pass
- [ ] Playwright passes
- [ ] Android debug build succeeds, APK produced
- [ ] Secret scan clean
- [ ] SQL/RLS tests executed against a DB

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
