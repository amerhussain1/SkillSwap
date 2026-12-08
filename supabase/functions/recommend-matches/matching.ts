// Deterministic matching logic for the recommend-matches Edge Function.
//
// PORTED from packages/shared/src/matching.ts (same scoring, same weights,
// same rotation jitter) so the Edge Function is self-contained and deployable
// without depending on the monorepo layout. Keep the two in sync: if the
// scoring weights change in packages/shared, change them here too.
// The Edge Function reuses this logic twice:
//   1. as a pre-filter that picks a bounded candidate set (top 20) to send
//      to Gemini, keeping AI cost and prompt size down;
//   2. as the deterministic fallback ranking when Gemini is unavailable.
//
// This module is pure (no Deno / network / env access) so it can be unit
// tested under Node as well as Deno.

export type LearningMode = "online" | "in_person" | "either";
export type ProficiencyLevel =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "expert";

export interface SkillInput {
  name: string;
  category?: string | null;
  proficiency_level?: ProficiencyLevel;
}

export interface CallerMatchInput {
  id?: string;
  teaches: SkillInput[];
  learns: SkillInput[];
  preferred_language?: string | null;
  learning_mode?: LearningMode | null;
}

export interface CandidateMatchInput {
  id: string;
  display_name?: string | null;
  bio?: string | null;
  preferred_language?: string | null;
  learning_mode?: LearningMode | null;
  teaches: SkillInput[];
  learns: SkillInput[];
  created_at?: string | null;
}

export interface ScoredCandidate {
  candidate_id: string;
  score: number;
  reason: string;
  matched_skills: string[];
  matched: {
    teaches_you: string[];
    wants_to_learn: string[];
    shared_categories: string[];
  };
}

export function normalizeSkillName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, "")
    .replace(/\s+/g, " ");
}

function skillMap(skills: SkillInput[]): Map<string, SkillInput> {
  const map = new Map<string, SkillInput>();
  for (const skill of skills) {
    const key = normalizeSkillName(skill.name);
    if (key && !map.has(key)) map.set(key, skill);
  }
  return map;
}

function intersect(
  source: Map<string, SkillInput>,
  target: Map<string, SkillInput>,
): SkillInput[] {
  const result: SkillInput[] = [];
  for (const [key, skill] of source) {
    if (target.has(key)) result.push(skill);
  }
  return result;
}

function categories(skills: SkillInput[]): Set<string> {
  const set = new Set<string>();
  for (const skill of skills) {
    if (skill.category) set.add(skill.category.trim().toLowerCase());
  }
  return set;
}

/** FNV-1a 32-bit hash → deterministic non-negative int. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function daySeed(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function rotationJitter(
  candidateId: string,
  callerId: string | undefined,
  seed: string,
): number {
  return hashString(`${candidateId}:${callerId ?? "anon"}:${seed}`) % 6;
}

function humanList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function buildReason(
  teachesYou: string[],
  wantsToLearn: string[],
  sharedCategories: string[],
  candidate: CandidateMatchInput,
  caller: CallerMatchInput,
): string {
  const parts: string[] = [];
  if (teachesYou.length > 0) {
    parts.push(`Teaches ${humanList(teachesYou)}, which you want to learn`);
  }
  if (wantsToLearn.length > 0) {
    parts.push(
      `wants to learn ${humanList(wantsToLearn)}, which you teach`,
    );
  }
  if (parts.length === 0 && sharedCategories.length > 0) {
    parts.push(`Shares your interest in ${humanList(sharedCategories)}`);
  }
  if (
    candidate.preferred_language &&
    caller.preferred_language &&
    candidate.preferred_language.toLowerCase() ===
      caller.preferred_language.toLowerCase()
  ) {
    parts.push(`same preferred language (${candidate.preferred_language})`);
  }
  let reason = parts.join(". ");
  if (reason.length === 0) reason = "Complementary skills and interests.";
  reason = reason.charAt(0).toUpperCase() + reason.slice(1);
  if (!reason.endsWith(".")) reason += ".";
  return reason.slice(0, 400);
}

export interface ScoreOptions {
  seed?: string;
  now?: Date;
}

export function scoreCandidate(
  caller: CallerMatchInput,
  candidate: CandidateMatchInput,
  options: ScoreOptions = {},
): ScoredCandidate {
  const callerTeaches = skillMap(caller.teaches);
  const callerLearns = skillMap(caller.learns);
  const candidateTeaches = skillMap(candidate.teaches);
  const candidateLearns = skillMap(candidate.learns);

  // Candidate can teach what the caller wants to learn.
  const teachesYou = intersect(candidateTeaches, callerLearns);
  // Candidate wants to learn what the caller teaches.
  const wantsToLearn = intersect(candidateLearns, callerTeaches);

  const callerCategories = new Set([
    ...categories(caller.teaches),
    ...categories(caller.learns),
  ]);
  const candidateCategories = new Set([
    ...categories(candidate.teaches),
    ...categories(candidate.learns),
  ]);
  const sharedCategories: string[] = [];
  for (const category of callerCategories) {
    if (candidateCategories.has(category)) sharedCategories.push(category);
  }

  let score = 0;

  const bidirectional = teachesYou.length > 0 && wantsToLearn.length > 0;
  if (bidirectional) score += 45;
  else if (teachesYou.length > 0 || wantsToLearn.length > 0) score += 30;

  score += Math.min(10, teachesYou.length * 5);
  score += Math.min(10, wantsToLearn.length * 5);
  score += Math.min(8, sharedCategories.length * 2);

  const candidateLanguage = candidate.preferred_language?.toLowerCase() ?? null;
  const callerLanguage = caller.preferred_language?.toLowerCase() ?? null;
  if (candidateLanguage && callerLanguage && candidateLanguage === callerLanguage) {
    score += 10;
  }

  const modeCompatible =
    !candidate.learning_mode ||
    !caller.learning_mode ||
    candidate.learning_mode === "either" ||
    caller.learning_mode === "either" ||
    candidate.learning_mode === caller.learning_mode;
  if (modeCompatible) score += 5;

  if (candidate.bio && candidate.bio.trim().length >= 20) score += 3;
  if (candidate.teaches.length >= 2 && candidate.learns.length >= 2) score += 3;
  if (candidate.created_at) {
    const ageMs =
      (options.now ?? new Date()).getTime() -
      new Date(candidate.created_at).getTime();
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < 1000 * 60 * 60 * 24 * 90) {
      score += 2;
    }
  }

  score += rotationJitter(candidate.id, caller.id, options.seed ?? daySeed(options.now));

  const matchedSkills = Array.from(
    new Set([
      ...teachesYou.map((s) => s.name),
      ...wantsToLearn.map((s) => s.name),
    ]),
  );

  return {
    candidate_id: candidate.id,
    score: Math.max(0, Math.min(100, Math.round(score))),
    reason: buildReason(
      teachesYou.map((s) => s.name),
      wantsToLearn.map((s) => s.name),
      sharedCategories,
      candidate,
      caller,
    ),
    matched_skills: matchedSkills,
    matched: {
      teaches_you: teachesYou.map((s) => s.name),
      wants_to_learn: wantsToLearn.map((s) => s.name),
      shared_categories: sharedCategories,
    },
  };
}

export function hasComplementaryOverlap(
  caller: CallerMatchInput,
  candidate: CandidateMatchInput,
): boolean {
  const callerTeaches = skillMap(caller.teaches);
  const callerLearns = skillMap(caller.learns);
  const candidateTeaches = skillMap(candidate.teaches);
  const candidateLearns = skillMap(candidate.learns);
  return (
    intersect(candidateTeaches, callerLearns).length > 0 ||
    intersect(candidateLearns, callerTeaches).length > 0
  );
}

export interface RankOptions extends ScoreOptions {
  requireComplementary?: boolean;
  limit?: number;
}

export function rankCandidates(
  caller: CallerMatchInput,
  candidates: CandidateMatchInput[],
  options: RankOptions = {},
): ScoredCandidate[] {
  const { requireComplementary = true, limit } = options;
  const scored = candidates
    .filter((candidate) => candidate.id !== caller.id)
    .filter(
      (candidate) =>
        !requireComplementary || hasComplementaryOverlap(caller, candidate),
    )
    .map((candidate) => scoreCandidate(caller, candidate, options))
    .sort(
      (a, b) => b.score - a.score || a.candidate_id.localeCompare(b.candidate_id),
    );

  return typeof limit === "number" ? scored.slice(0, limit) : scored;
}

export function toSkillInputs(
  assignments: {
    skill?: { name: string; category?: string | null } | null;
    name?: string;
    proficiency_level?: string;
  }[],
): SkillInput[] {
  const result: SkillInput[] = [];
  for (const item of assignments) {
    const name = item.skill?.name ?? item.name;
    if (!name) continue;
    result.push({
      name,
      category: item.skill?.category ?? null,
      proficiency_level: item.proficiency_level as ProficiencyLevel | undefined,
    });
  }
  return result;
}
