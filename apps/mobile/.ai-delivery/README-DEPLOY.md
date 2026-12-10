# Deploying the real AI integration (Gemini match recommendations)

The mobile app is ALREADY wired for this — `src/lib/recommendations.ts`
calls the `recommend-matches` Edge Function and falls back to the local
ranking only when the function is missing/failing. Deploying this function
switches the app to real AI matches (HomeScreen then shows
"Recommended by AI…").

## 1. Copy the function into the repo

From a PowerShell window (I can only write inside apps/mobile, so deliver
the files there and copy them to the repo root):

```powershell
# Creates supabase/functions/recommend-matches/ with index.ts
New-Item -ItemType Directory -Force D:\SkillSwap\supabase\functions\recommend-matches | Out-Null
Copy-Item D:\SkillSwap\apps\mobile\.ai-delivery\supabase\functions\recommend-matches\index.ts `
          D:\SkillSwap\supabase\functions\recommend-matches\index.ts
```

## 2. Get a Gemini API key

- Google AI Studio → https://aistudio.google.com/apikey → Create API key.
- Keep it private. It lives ONLY in Supabase secrets — never in the app,
  never in the repo.

## 3. Set the secret + deploy (requires the Supabase CLI)

```powershell
# Login + link once (project ref is in your SUPABASE_URL:
# https://<ref>.supabase.co → <ref> is the project ref)
cd D:\SkillSwap\supabase
supabase login
supabase link --project-ref <your-project-ref>

# Store the key as a secret (paste it when prompted or inline):
supabase secrets set GEMINI_API_KEY=<your-key>
# Optional — pin/switch the model:
supabase secrets set GEMINI_MODEL=gemini-2.0-flash

# Deploy (verify_jwt stays ON so only signed-in users can call it):
supabase functions deploy recommend-matches --project-ref <your-project-ref>
```

No Supabase CLI? Alternative: Supabase Dashboard → Edge Functions →
Create → paste `index.ts` → Deploy; then **Dashboard → Edge Functions →
recommend-matches → Secrets/Environment variables** → add
`GEMINI_API_KEY` (project-level secrets also work).

## 4. Verify

a) Direct check (replace <ref> and <TOKEN> with a valid user access
   token from the app or `supabase auth`):

```powershell
curl.exe -X POST "https://<ref>.supabase.co/functions/v1/recommend-matches" `
  -H "Authorization: Bearer <TOKEN>" `
  -H "Content-Type: application/json" `
  -d "{\"limit\":5}"
```

Expected: JSON with `"source":"ai"` and a `matches` array.

b) In the app: reload Metro, open the Home tab (signed in).
   Expected notice: **"Recommended by AI, ranked by how well your teach
   and learn skills fit together."**

c) Logs: Dashboard → Edge Functions → recommend-matches → Logs (or
   `supabase functions logs recommend-matches`).

## Notes

- `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` are
  injected automatically into every Edge Function by Supabase — do not
  set them manually.
- The function stores each result in `match_cache` (30-min TTL) for the
  future cache path; a failed cache write is non-fatal.
- If Gemini fails (key missing, quota, bad output), the function returns
  503 and the app silently uses the deterministic ranking — the UI never
  claims "AI" unless the AI actually produced the result.
- Recommended model: `gemini-2.0-flash` (fast, cheap, JSON mode). You can
  switch models any time via the `GEMINI_MODEL` secret.
