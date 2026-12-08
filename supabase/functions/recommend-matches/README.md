# recommend-matches — SkillSwap Edge Function

Gemini AI matching for SkillSwap, called **only** from this Edge Function —
never from the mobile client (Master §11). Deterministic skill-overlap
ranking runs first and is also the fallback when Gemini is unavailable.

## What it does

1. Authenticates the caller via the `Authorization: Bearer <JWT>` header
   (`supabase.auth.getUser`); anonymous/invalid tokens get `401`.
2. Rate-limits per user: **10 calls / rolling 60 s** (in-memory map — see
   `rate_limit.ts` for its limits: per-isolate only, resets on cold start /
   redeploy; not a billing control).
3. Loads the caller's teach/learn skills and eligible candidates from the
   database **with the caller's JWT, so RLS applies**. Candidates come from
   the `public_profiles` view (active + onboarded users only, safe public
   projection — no phone/email — with average rating / review count).
   Self, inactive/non-onboarded users, already-connected users and users
   with a pending/accepted request with the caller are excluded.
4. Deterministic skill-overlap filtering first (`matching.ts`, ported from
   `packages/shared/src/matching.ts` — complementarity, skill/category
   similarity, proficiency, language, learning mode) picks the **top 20**
   candidates, bounding Gemini cost.
5. If `GEMINI_API_KEY` is set, calls the Gemini REST API
   (`generativelanguage.googleapis.com/v1beta`, model from `GEMINI_MODEL`
   or default `gemini-2.0-flash`, `generateContent` with
   `responseMimeType: "application/json"`, 8 s timeout). Only
   non-sensitive data is sent: opaque candidate UUID, display name /
   username, bio, skill names + category + proficiency, preferred
   language, learning mode. **Never** phone numbers, email addresses, or
   auth IDs.
6. Strictly validates the model JSON (manual validation in
   `validation.ts`, mirroring `geminiRecommendationSchema` in
   `packages/shared/src/schemas.ts`): unknown IDs, duplicate IDs,
   malformed scores and missing/short reasons are rejected. Every
   returned candidate is re-checked server-side against the eligible
   pool before being returned.
7. Any AI failure — no key, invalid JSON, quota/rate limit, timeout,
   safety block, or eligibility re-check failure — returns the
   deterministic ranking with `source: "fallback"`. An AI failure never
   fails the whole request.

## Files

| File | Purpose |
| --- | --- |
| `index.ts` | Deno.serve handler: auth, rate limit, DB loads, orchestration |
| `matching.ts` | Deterministic scoring/ranking (port of `packages/shared/src/matching.ts`) |
| `validation.ts` | Request-body + Gemini-output validation (pure, tested) |
| `rate_limit.ts` | In-memory per-user rate limit (pure, tested) |
| `gemini.ts` | Gemini REST call, prompt, failure classification (pure, tested) |
| `recommend.test.ts` | Unit tests for the pure modules (run with `deno test` or `node --test`) |

No caching is implemented in this function: `source` is `"ai"` or
`"fallback"` only. The `match_cache` / `ai_requests` tables in the
migrations are not written by this function.

Pagination note: AI ranking covers the first 20 results. Requests with
`offset >= 20` are served from the deterministic ranking directly.

## Request / response contract

Request — `POST https://<project-ref>.supabase.co/functions/v1/recommend-matches`

```http
Authorization: Bearer <user JWT>
Content-Type: application/json

{ "limit": 10, "offset": 0 }   // both optional; limit default 10, max 20; offset default 0, max 200
```

Response — `200` (matches `RecommendationResponse` in `packages/shared/src/types.ts`):

```json
{
  "matches": [
    {
      "candidate_id": "uuid",
      "score": 87,
      "reason": "Teaches Python, which you want to learn.",
      "matched_skills": ["Python", "Guitar"],
      "profile": { "id": "uuid", "username": "alice", "display_name": "Alice", "bio": "...", "avatar_url": null, "preferred_language": "English", "learning_mode": "online", "created_at": "..." },
      "teach_skills": [{ "name": "Python", "type": "teach", "proficiency_level": "expert" }],
      "learn_skills": [{ "name": "Guitar", "type": "learn", "proficiency_level": "intermediate" }],
      "rating": { "user_id": "uuid", "rating_count": 3, "average_rating": 4.67, "last_review_at": null }
    }
  ],
  "source": "ai",
  "generated_at": "2026-12-08T11:00:00.000Z"
}
```

`rating` is `null` when the candidate has no reviews. `last_review_at`
is always `null` (the `public_profiles` view does not carry it).

Errors (JSON `{ "error": "<code>" }`):

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `invalid_json_body` / validation message | Bad request body |
| 401 | `unauthorized` | Missing/invalid/anonymous JWT |
| 403 | `onboarding_required` | Caller has not completed onboarding or is deactivated |
| 404 | `profile_not_found` | No profile row for the caller |
| 405 | `method_not_allowed` | Not POST/OPTIONS |
| 429 | `rate_limited` (+ `retry_after_seconds`) | > 10 calls/min for this user |
| 500 | `server_error` / `server_misconfigured` | DB/config failure |

## Deploy (owner approval required first)

```bash
# 1. Rotate the previously shared Gemini key FIRST (it is compromised):
#    Google AI Studio -> API keys -> delete the old key, create a new one.
#    Never reuse the old key.

# 2. Set the secret on the hosted project (project ref vvfemucrcnixcuflmubo):
supabase secrets set GEMINI_API_KEY=<new-rotated-key> --project-ref vvfemucrcnixcuflmubo
# Optional (defaults to gemini-2.0-flash):
supabase secrets set GEMINI_MODEL=gemini-2.0-flash --project-ref vvfemucrcnixcuflmubo

# 3. Deploy (only after explicit owner approval):
supabase functions deploy recommend-matches --project-ref vvfemucrcnixcuflmubo
```

`SUPABASE_URL` / `SUPABASE_ANON_KEY` are auto-injected by Supabase for
deployed functions — do not set them as secrets. No `config.toml`
registration is needed: functions under `supabase/functions/` are
auto-discovered (this project uses `supabase/config.jsonc`).

## Testing

This project does **not** use the Docker/local Supabase stack
(`supabase start` / `supabase functions serve` are not used). Test the
pure logic locally, then test the deployed function with `curl`.

```bash
# 1. Pure-module unit tests (no Deno, no Supabase needed):
cd supabase/functions/recommend-matches
node --test recommend.test.ts
# or, if Deno is installed:
deno test --allow-net recommend.test.ts

# 2. Typecheck (Deno not installed in this environment; tsc with stubs):
#    see verification notes in the implementation report.

# 3. Live test against the DEPLOYED function (after deploy + secret set):
curl -X POST "https://vvfemucrcnixcuflmubo.supabase.co/functions/v1/recommend-matches" \
  -H "Authorization: Bearer <USER_JWT>" \
  -H "apikey: <SUPABASE_ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"limit": 5}'

# 4. Fallback behaviour check: with GEMINI_API_KEY unset (or removed via
#    `supabase secrets unset GEMINI_API_KEY`), the same call must still
#    return 200 with "source": "fallback" and deterministic matches.
#    With the key set and Gemini reachable, expect "source": "ai".
```

Expected curl results: `200` with `matches` (possibly empty if no other
onboarded user has complementary skills), `source` `"ai"` or
`"fallback"`, and no phone/email fields anywhere in the response. A
`401` means the JWT is missing/expired — sign in again in the app and
retry with a fresh token.
