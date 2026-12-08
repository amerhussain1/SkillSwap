// Tests for the pure modules of recommend-matches:
// matching.ts, validation.ts, rate_limit.ts, gemini.ts (fetch stubbed).
// index.ts (Deno.serve + live Supabase) is NOT covered here; verify it
// against the deployed function with curl — see README.md.
//
// Run with either:
//   deno test --allow-net recommend.test.ts   (from this directory)
//   node --test recommend.test.ts             (Node >= 22.6, type stripping)
// No Deno or Supabase runtime is needed for these tests.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  callGemini,
  buildGeminiPrompt,
  buildGeminiCandidates,
} from "./gemini.ts";
import {
  rankCandidates,
  scoreCandidate,
  hasComplementaryOverlap,
  type CallerMatchInput,
  type CandidateMatchInput,
} from "./matching.ts";
import { checkRateLimit, clearRateLimits } from "./rate_limit.ts";
import {
  parseRequestParams,
  validateGeminiOutput,
} from "./validation.ts";

const CALLER_ID = "11111111-1111-1111-1111-111111111111";
const CAND_A = "22222222-2222-2222-2222-222222222222";
const CAND_B = "33333333-3333-3333-3333-333333333333";
const CAND_C = "44444444-4444-4444-4444-444444444444";

const caller: CallerMatchInput = {
  id: CALLER_ID,
  teaches: [{ name: "Guitar", category: "Music", proficiency_level: "advanced" }],
  learns: [{ name: "Python", category: "Technology" }],
  preferred_language: "English",
  learning_mode: "online",
};

function candidate(overrides: Partial<CandidateMatchInput> = {}): CandidateMatchInput {
  return {
    id: overrides.id ?? CAND_A,
    display_name: "Test Candidate",
    bio: "I enjoy sharing skills and learning together with people.",
    preferred_language: "English",
    learning_mode: "online",
    teaches: [{ name: "Python", category: "Technology", proficiency_level: "expert" }],
    learns: [{ name: "Guitar", category: "Music" }],
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

// --- request params ---------------------------------------------------------

describe("parseRequestParams", () => {
  it("defaults to limit 10, offset 0 for an absent body", () => {
    assert.deepEqual(parseRequestParams(undefined), {
      ok: true,
      params: { limit: 10, offset: 0 },
    });
    assert.deepEqual(parseRequestParams(null), {
      ok: true,
      params: { limit: 10, offset: 0 },
    });
  });

  it("clamps limit to [1, 20] and offset to [0, 200]", () => {
    assert.deepEqual(parseRequestParams({ limit: 99, offset: 500 }), {
      ok: true,
      params: { limit: 20, offset: 200 },
    });
    assert.deepEqual(parseRequestParams({ limit: 0, offset: -5 }), {
      ok: true,
      params: { limit: 1, offset: 0 },
    });
    assert.deepEqual(parseRequestParams({ limit: 5.9 }), {
      ok: true,
      params: { limit: 5, offset: 0 },
    });
  });

  it("rejects non-object bodies and non-numeric limit/offset", () => {
    assert.equal(parseRequestParams([1, 2]).ok, false);
    assert.equal(parseRequestParams("x").ok, false);
    assert.equal(parseRequestParams({ limit: "10" }).ok, false);
    assert.equal(parseRequestParams({ offset: true }).ok, false);
    assert.equal(parseRequestParams({ limit: Number.NaN }).ok, false);
  });
});

// --- deterministic matching (ported logic) ----------------------------------

describe("deterministic matching", () => {
  it("scores a bidirectional match higher than a one-direction match", () => {
    const both = candidate();
    const oneWay = candidate({ id: CAND_B, learns: [] });
    const bothScore = scoreCandidate(caller, both, { seed: "2026-01-01" }).score;
    const oneWayScore = scoreCandidate(caller, oneWay, { seed: "2026-01-01" }).score;
    assert.ok(bothScore > oneWayScore);
  });

  it("detects complementary overlap in both directions", () => {
    assert.equal(hasComplementaryOverlap(caller, candidate()), true);
    assert.equal(
      hasComplementaryOverlap(
        caller,
        candidate({ teaches: [{ name: "Cooking" }], learns: [{ name: "Gardening" }] }),
      ),
      false,
    );
  });

  it("rankCandidates excludes self and non-complementary candidates", () => {
    const ranked = rankCandidates(
      caller,
      [
        candidate(),
        candidate({ id: CAND_B, teaches: [{ name: "Cooking" }], learns: [{ name: "Gardening" }] }),
        candidate({ id: CALLER_ID }),
      ],
      { seed: "2026-01-01" },
    );
    assert.deepEqual(ranked.map((r) => r.candidate_id), [CAND_A]);
  });

  it("is deterministic for the same seed", () => {
    const a = rankCandidates(caller, [candidate(), candidate({ id: CAND_B })], { seed: "2026-01-01" });
    const b = rankCandidates(caller, [candidate(), candidate({ id: CAND_B })], { seed: "2026-01-01" });
    assert.deepEqual(a, b);
  });
});

// --- Gemini output validation -----------------------------------------------

describe("validateGeminiOutput", () => {
  const allowed = new Set([CAND_A, CAND_B]);

  it("accepts a valid object payload", () => {
    const result = validateGeminiOutput(
      {
        matches: [
          { candidate_id: CAND_A, score: 87, reason: "Teaches Python, wants Guitar.", matched_skills: ["Python", "Guitar"] },
        ],
      },
      allowed,
    );
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.matches[0].candidate_id, CAND_A);
      assert.equal(result.matches[0].score, 87);
    }
  });

  it("accepts a bare array payload", () => {
    const result = validateGeminiOutput(
      [{ candidate_id: CAND_B, score: 50, reason: "Good overlap here.", matched_skills: [] }],
      allowed,
    );
    assert.equal(result.ok, true);
  });

  it("rejects unknown IDs, duplicates, bad scores and missing reasons", () => {
    const result = validateGeminiOutput(
      {
        matches: [
          { candidate_id: "99999999-9999-9999-9999-999999999999", score: 99, reason: "Invented candidate.", matched_skills: [] },
          { candidate_id: CAND_A, score: 150, reason: "Score out of range.", matched_skills: [] },
          { candidate_id: CAND_A, score: 80, reason: "x", matched_skills: [] },
          { candidate_id: CAND_B, score: 70, reason: "Valid entry here.", matched_skills: ["Python"] },
          { candidate_id: CAND_B, score: 60, reason: "Duplicate of the valid one.", matched_skills: [] },
        ],
      },
      allowed,
    );
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.deepEqual(result.matches.map((m) => m.candidate_id), [CAND_B]);
    }
  });

  it("rejects malformed payloads and empty results", () => {
    assert.equal(validateGeminiOutput("not json", allowed).ok, false);
    assert.equal(validateGeminiOutput({ matches: "nope" }, allowed).ok, false);
    assert.equal(validateGeminiOutput({ matches: [] }, allowed).ok, false);
    assert.equal(validateGeminiOutput({ nope: [] }, allowed).ok, false);
    assert.equal(
      validateGeminiOutput(
        { matches: [{ candidate_id: CAND_A, score: "high", reason: "Bad score type.", matched_skills: [] }] },
        allowed,
      ).ok,
      false,
    );
  });
});

// --- rate limit --------------------------------------------------------------

describe("checkRateLimit", () => {
  it("allows 10 calls per minute, blocks the 11th, then recovers", () => {
    clearRateLimits();
    const t0 = 1_000_000;
    for (let i = 0; i < 10; i++) {
      assert.equal(checkRateLimit("user-1", t0 + i * 1000).allowed, true);
    }
    const blocked = checkRateLimit("user-1", t0 + 10_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds > 0);
    // A different user is unaffected.
    assert.equal(checkRateLimit("user-2", t0 + 10_000).allowed, true);
    // After the window slides past the first call, the user is allowed again.
    assert.equal(checkRateLimit("user-1", t0 + 61_000).allowed, true);
  });
});

// --- Gemini call (stubbed fetch) ----------------------------------------------

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("callGemini", () => {
  const usernames = new Map<string, string | null>([[CAND_A, "alice"]]);

  it("parses a valid model response and sends only non-sensitive data", async () => {
    let capturedBody = "";
    let capturedHeaders: Record<string, string> = {};
    const stubFetch = (async (_url: unknown, init?: RequestInit): Promise<Response> => {
      capturedBody = String(init?.body ?? "");
      capturedHeaders = Object.fromEntries(
        new Headers(init?.headers as HeadersInit).entries(),
      );
      return jsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    matches: [
                      { candidate_id: CAND_A, score: 91, reason: "Teaches Python, wants Guitar.", matched_skills: ["Python"] },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      });
    }) as unknown as typeof fetch;

    const result = await callGemini({
      apiKey: "test-key",
      model: "gemini-2.0-flash",
      caller,
      candidates: [candidate()],
      usernames,
      fetchImpl: stubFetch,
      timeoutMs: 5000,
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.matches[0].candidate_id, CAND_A);

    // Privacy: no phone, email, or auth identifiers in the request body.
    assert.ok(!/phone|e164|@|email/i.test(capturedBody), "body must not contain contact data");
    assert.ok(capturedBody.includes(CAND_A), "body must contain the opaque candidate id");
    // Key travels only in the header, never in the body or URL.
    assert.equal(capturedHeaders["x-goog-api-key"], "test-key");
    assert.ok(!capturedBody.includes("test-key"));
  });

  it("maps 429 to quota and invalid JSON to invalid", async () => {
    const quotaFetch = (async (): Promise<Response> =>
      new Response("quota exceeded", { status: 429 })) as unknown as typeof fetch;
    const quota = await callGemini({
      apiKey: "k", model: "gemini-2.0-flash", caller,
      candidates: [candidate()], usernames,
      fetchImpl: quotaFetch,
    });
    assert.deepEqual(quota, { ok: false, reason: "quota" });

    const badJsonFetch = (async (): Promise<Response> =>
      jsonResponse({ candidates: [{ content: { parts: [{ text: "not json at all" }] } }] })) as unknown as typeof fetch;
    const badJson = await callGemini({
      apiKey: "k", model: "gemini-2.0-flash", caller,
      candidates: [candidate()], usernames,
      fetchImpl: badJsonFetch,
    });
    assert.deepEqual(badJson, { ok: false, reason: "invalid" });
  });

  it("maps an abort/timeout to timeout", async () => {
    const hangingFetch = ((_url: unknown, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation timed out.", "TimeoutError"));
        });
      })) as unknown as typeof fetch;
    const result = await callGemini({
      apiKey: "k", model: "gemini-2.0-flash", caller,
      candidates: [candidate()], usernames,
      fetchImpl: hangingFetch,
      timeoutMs: 50,
    });
    assert.deepEqual(result, { ok: false, reason: "timeout" });
  });

  it("builds a prompt that constrains the model to supplied IDs only", () => {
    const payload = buildGeminiCandidates([candidate()], usernames);
    const prompt = buildGeminiPrompt(caller, payload);
    assert.ok(prompt.includes(CAND_A));
    assert.ok(prompt.includes("ONLY the candidates below"));
    assert.ok(!/phone|email/i.test(prompt));
  });

  it("treats a safety-blocked response as invalid (fallback path)", async () => {
    const blockedFetch = (async (): Promise<Response> =>
      jsonResponse({ promptFeedback: { blockReason: "SAFETY" }, candidates: [] })) as unknown as typeof fetch;
    const result = await callGemini({
      apiKey: "k", model: "gemini-2.0-flash", caller,
      candidates: [candidate()], usernames,
      fetchImpl: blockedFetch,
    });
    assert.deepEqual(result, { ok: false, reason: "invalid" });
  });
});
