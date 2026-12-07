import { describe, expect, it } from "vitest";
import {
  hasComplementaryOverlap,
  rankCandidates,
  scoreCandidate,
  type CandidateMatchInput,
  type CallerMatchInput,
} from "./matching";

const caller: CallerMatchInput = {
  id: "11111111-1111-1111-1111-111111111111",
  teaches: [{ name: "Guitar", category: "Music" }],
  learns: [{ name: "Python", category: "Technology" }],
  preferred_language: "English",
  learning_mode: "online",
};

function candidate(overrides: Partial<CandidateMatchInput> = {}): CandidateMatchInput {
  return {
    id: overrides.id ?? "22222222-2222-2222-2222-222222222222",
    display_name: "Test Candidate",
    bio: "I enjoy sharing skills and learning together with people.",
    preferred_language: "English",
    learning_mode: "online",
    teaches: [{ name: "Python", category: "Technology" }],
    learns: [{ name: "Guitar", category: "Music" }],
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

describe("deterministic matching", () => {
  it("scores a bidirectional match higher than a one-direction match", () => {
    const both = candidate();
    const oneWay = candidate({
      id: "33333333-3333-3333-3333-333333333333",
      learns: [],
    });
    const bothScore = scoreCandidate(caller, both, { seed: "2026-01-01" }).score;
    const oneWayScore = scoreCandidate(caller, oneWay, { seed: "2026-01-01" }).score;
    expect(bothScore).toBeGreaterThan(oneWayScore);
  });

  it("detects complementary overlap in both directions", () => {
    expect(hasComplementaryOverlap(caller, candidate())).toBe(true);
    expect(
      hasComplementaryOverlap(
        caller,
        candidate({ teaches: [{ name: "Cooking" }], learns: [{ name: "Gardening" }] }),
      ),
    ).toBe(false);
  });

  it("produces a human-readable reason and matched skills", () => {
    const scored = scoreCandidate(caller, candidate(), { seed: "2026-01-01" });
    expect(scored.reason.toLowerCase()).toContain("python");
    expect(scored.reason.toLowerCase()).toContain("guitar");
    expect(scored.matched_skills).toEqual(expect.arrayContaining(["Python", "Guitar"]));
    expect(scored.score).toBeGreaterThanOrEqual(0);
    expect(scored.score).toBeLessThanOrEqual(100);
  });

  it("is deterministic for the same seed and excludes self", () => {
    const a = scoreCandidate(caller, candidate(), { seed: "2026-01-01" });
    const b = scoreCandidate(caller, candidate(), { seed: "2026-01-01" });
    expect(a.score).toBe(b.score);
    const ranked = rankCandidates(caller, [candidate({ id: caller.id! }), candidate()], {
      seed: "2026-01-01",
    });
    expect(ranked).toHaveLength(1);
  });

  it("filters out unrelated candidates when complementary is required", () => {
    const ranked = rankCandidates(
      caller,
      [
        candidate(),
        candidate({
          id: "44444444-4444-4444-4444-444444444444",
          teaches: [{ name: "Chess" }],
          learns: [{ name: "Yoga" }],
        }),
      ],
      { seed: "2026-01-01" },
    );
    expect(ranked.map((r) => r.candidate_id)).toEqual([
      "22222222-2222-2222-2222-222222222222",
    ]);
  });
});
