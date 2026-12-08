// Gemini call for recommend-matches (REST API, no SDK dependency).
//
// Privacy contract (Master §11): ONLY non-sensitive data leaves the server.
// The payload sent to Gemini contains, per candidate, an opaque UUID plus
// display name / username, bio, teach/learn skill names with category and
// proficiency, preferred language and learning mode. It NEVER contains
// phone numbers, email addresses, auth IDs, or any other contact data —
// the candidate type used here has no such fields, so they cannot leak.
// The API key is passed in the `x-goog-api-key` header only; it is never
// logged, never put in a URL, and never included in any error returned to
// the client.
//
// Failure contract: every failure mode returns { ok: false, reason } and
// the handler falls back to deterministic ranking — an AI failure never
// fails the whole request. Timeout is 8s via AbortSignal.timeout.

import type {
  CallerMatchInput,
  CandidateMatchInput,
} from "./matching.ts";
import {
  validateGeminiOutput,
  type GeminiMatch,
} from "./validation.ts";

export type { GeminiMatch } from "./validation.ts";

export const GEMINI_TIMEOUT_MS = 8_000;
export const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";

export type GeminiFailureReason =
  | "unavailable" // network error / non-2xx (other than quota) / blocked
  | "invalid" // bad key / bad request / unparseable or invalid model JSON
  | "quota" // 429 or quota-exceeded 403
  | "timeout"; // exceeded GEMINI_TIMEOUT_MS

export type GeminiResult =
  | { ok: true; matches: GeminiMatch[] }
  | { ok: false; reason: GeminiFailureReason };

export interface GeminiCandidatePayload {
  candidate_id: string;
  display_name: string | null;
  username?: string | null;
  bio: string | null;
  preferred_language: string | null;
  learning_mode: string | null;
  teaches: { name: string; category: string | null; proficiency: string }[];
  learns: { name: string; category: string | null; proficiency: string }[];
}

/**
 * Build the minimal, non-sensitive candidate payload for Gemini.
 * `username` is included only as a display label; no contact data exists
 * on this type by construction.
 */
export function buildGeminiCandidates(
  candidates: CandidateMatchInput[],
  usernames: Map<string, string | null>,
): GeminiCandidatePayload[] {
  return candidates.map((c) => ({
    candidate_id: c.id,
    display_name: c.display_name ?? null,
    username: usernames.get(c.id) ?? null,
    bio: c.bio ?? null,
    preferred_language: c.preferred_language ?? null,
    learning_mode: c.learning_mode ?? null,
    teaches: c.teaches.map((s) => ({
      name: s.name,
      category: s.category ?? null,
      proficiency: s.proficiency_level ?? "intermediate",
    })),
    learns: c.learns.map((s) => ({
      name: s.name,
      category: s.category ?? null,
      proficiency: s.proficiency_level ?? "intermediate",
    })),
  }));
}

export function buildGeminiPrompt(
  caller: CallerMatchInput,
  candidates: GeminiCandidatePayload[],
): string {
  const callerTeaches = caller.teaches.map((s) => s.name).join(", ") || "none";
  const callerLearns = caller.learns.map((s) => s.name).join(", ") || "none";
  return [
    "You rank skill-exchange partners for a user of the SkillSwap app.",
    "Rank ONLY the candidates below, using ONLY their candidate_id values.",
    "Do not invent candidates, skills, or contact details.",
    "",
    "Rank by complementarity first: a candidate who teaches a skill the user",
    "wants to learn, and/or wants to learn a skill the user teaches, ranks",
    "highest. Then consider skill/category similarity, proficiency, shared",
    "preferred language, and compatible learning mode.",
    "",
    `User teaches: ${callerTeaches}.`,
    `User wants to learn: ${callerLearns}.`,
    `User preferred language: ${caller.preferred_language ?? "unspecified"}.`,
    `User learning mode: ${caller.learning_mode ?? "unspecified"}.`,
    "",
    `Candidates (JSON): ${JSON.stringify(candidates)}`,
    "",
    "Return ONLY a JSON object of this exact shape, with no other text:",
    '{"matches": [{"candidate_id": "<uuid from the list>", "score": 0-100,',
    '"reason": "one short sentence, max 280 characters",',
    '"matched_skills": ["skill names from that candidate only, max 6"]}]}',
    "Order matches by score, highest first. Omit candidates with no overlap.",
  ].join("\n");
}

interface GeminiPart {
  text?: string;
}

function extractModelText(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const root = data as Record<string, unknown>;
  const candidates = root.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const first = candidates[0] as Record<string, unknown> | undefined;
  const content = first?.content as Record<string, unknown> | undefined;
  const parts = content?.parts;
  if (!Array.isArray(parts)) return null;
  const text = parts
    .map((p) => (p as GeminiPart).text ?? "")
    .join("")
    .trim();
  return text.length > 0 ? text : null;
}

function classifyHttpError(status: number, bodyText: string): GeminiFailureReason {
  if (status === 429) return "quota";
  // Gemini returns 403 with a quota message when the free-tier quota is hit.
  if (status === 403 && /quota|rateLimitExceeded/i.test(bodyText)) return "quota";
  if (status === 400 || status === 401 || status === 403) return "invalid";
  return "unavailable";
}

export interface CallGeminiInput {
  apiKey: string;
  model: string;
  caller: CallerMatchInput;
  candidates: CandidateMatchInput[];
  usernames: Map<string, string | null>;
  /** Injectable for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export async function callGemini(input: CallGeminiInput): Promise<GeminiResult> {
  const {
    apiKey,
    model,
    caller,
    candidates,
    usernames,
    fetchImpl = fetch,
    timeoutMs = GEMINI_TIMEOUT_MS,
  } = input;

  const payload = buildGeminiCandidates(candidates, usernames);
  const allowedIds = new Set(payload.map((c) => c.candidate_id));
  const prompt = buildGeminiPrompt(caller, payload);

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.3,
          maxOutputTokens: 2048,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return { ok: false, reason: "timeout" };
    }
    // AbortError from AbortSignal.timeout also surfaces as a DOMException
    // named "AbortError" in some runtimes; treat aborts as timeouts.
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, reason: "timeout" };
    }
    return { ok: false, reason: "unavailable" };
  }

  if (!response.ok) {
    let bodyText = "";
    try {
      bodyText = await response.text();
    } catch {
      bodyText = "";
    }
    return { ok: false, reason: classifyHttpError(response.status, bodyText) };
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return { ok: false, reason: "invalid" };
  }

  // Safety filter / content block: no usable text means no ranking.
  const root = data as Record<string, unknown>;
  if (
    typeof root.promptFeedback === "object" &&
    root.promptFeedback !== null &&
    typeof (root.promptFeedback as Record<string, unknown>).blockReason === "string"
  ) {
    return { ok: false, reason: "invalid" };
  }

  const text = extractModelText(data);
  if (text === null) return { ok: false, reason: "invalid" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: "invalid" };
  }

  const validated = validateGeminiOutput(parsed, allowedIds);
  if (!validated.ok) return { ok: false, reason: "invalid" };
  return { ok: true, matches: validated.matches };
}
