import { describe, expect, it } from "vitest";
import {
  geminiRecommendationSchema,
  onboardingSchema,
  phoneSchema,
  reviewSchema,
  usernameSchema,
} from "./schemas";
import { buildWhatsAppUrl, initialsFromName, isValidPhone } from "./utils";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("validation schemas", () => {
  it("normalizes and validates usernames", () => {
    expect(usernameSchema.parse("  Ayesha_K  ")).toBe("ayesha_k");
    expect(() => usernameSchema.parse("ab")).toThrow();
    expect(() => usernameSchema.parse("has space")).toThrow();
    expect(() => usernameSchema.parse("bad!chars")).toThrow();
  });

  it("validates E.164 phone numbers", () => {
    expect(phoneSchema.parse("+923001234567")).toBe("+923001234567");
    expect(() => phoneSchema.parse("03001234567")).toThrow();
    expect(() => phoneSchema.parse("+0123")).toThrow();
    expect(isValidPhone("+14155552671")).toBe(true);
  });

  it("requires teach and learn skills during onboarding", () => {
    const base = {
      display_name: "Ayesha Khan",
      username: "ayesha",
      bio: "I love teaching and learning.",
      phone_e164: "+923001234567",
      preferred_language: "English",
      learning_mode: "online" as const,
    };
    expect(() => onboardingSchema.parse(base)).toThrow();
    const valid = onboardingSchema.parse({
      ...base,
      teach_skills: [{ skill_id: uuid(1) }],
      learn_skills: [{ skill_id: uuid(2) }],
    });
    expect(valid.teach_skills[0].proficiency_level).toBe("intermediate");
    expect(() =>
      onboardingSchema.parse({
        ...base,
        teach_skills: [{ skill_id: uuid(1) }, { skill_id: uuid(1) }],
        learn_skills: [{ skill_id: uuid(2) }],
      }),
    ).toThrow();
  });

  it("bounds review ratings between 1 and 5", () => {
    expect(reviewSchema.parse({ session_id: uuid(3), rating: 5 }).rating).toBe(5);
    expect(() => reviewSchema.parse({ session_id: uuid(3), rating: 0 })).toThrow();
    expect(() => reviewSchema.parse({ session_id: uuid(3), rating: 6 })).toThrow();
    expect(() => reviewSchema.parse({ session_id: uuid(3), rating: 3.5 })).toThrow();
  });

  it("rejects malformed Gemini output", () => {
    expect(() =>
      geminiRecommendationSchema.parse({
        matches: [{ candidate_id: "not-a-uuid", score: 200, reason: "x", matched_skills: [] }],
      }),
    ).toThrow();
    const parsed = geminiRecommendationSchema.parse({
      matches: [
        {
          candidate_id: uuid(4),
          score: 88,
          reason: "Strong complementary skills.",
          matched_skills: ["Python"],
        },
      ],
    });
    expect(parsed.matches[0].score).toBe(88);
  });
});

describe("utilities", () => {
  it("builds WhatsApp URLs from authorized numbers only", () => {
    expect(buildWhatsAppUrl("+92 300 1234567")).toBe("https://wa.me/923001234567");
    expect(buildWhatsAppUrl("+14155552671", "Hi there")).toBe(
      "https://wa.me/14155552671?text=Hi%20there",
    );
    expect(() => buildWhatsAppUrl("+123")).toThrow();
  });

  it("derives avatar initials", () => {
    expect(initialsFromName("Ayesha Khan")).toBe("AK");
    expect(initialsFromName("madonna")).toBe("MA");
    expect(initialsFromName(null)).toBe("?");
  });
});
