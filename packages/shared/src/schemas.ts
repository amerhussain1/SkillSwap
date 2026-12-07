import { z } from "zod";
import {
  E164_REGEX,
  LEARNING_MODES,
  LIMITS,
  PROFICIENCY_LEVELS,
  USERNAME_REGEX,
} from "./constants";

export const usernameSchema = z.preprocess(
  (value) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  z
    .string()
    .regex(
      USERNAME_REGEX,
      "Username must be 3–30 characters: lowercase letters, numbers or underscore.",
    ),
);

export const phoneSchema = z
  .string()
  .trim()
  .regex(
    E164_REGEX,
    "Enter a valid international phone number including country code, e.g. +923001234567.",
  );

export const learningModeSchema = z.enum(LEARNING_MODES);
export const proficiencySchema = z.enum(PROFICIENCY_LEVELS);

export const languageSchema = z
  .string()
  .trim()
  .min(2, "Select a language.")
  .max(40, "Language name is too long.");

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Display name must be at least 2 characters.")
  .max(LIMITS.displayName, `Display name must be at most ${LIMITS.displayName} characters.`);

export const bioSchema = z
  .string()
  .trim()
  .max(LIMITS.bio, `Bio must be at most ${LIMITS.bio} characters.`);

export const profileFieldsSchema = z.object({
  display_name: displayNameSchema,
  username: usernameSchema,
  bio: bioSchema.optional().nullable(),
  phone_e164: phoneSchema,
  preferred_language: languageSchema,
  learning_mode: learningModeSchema,
});

export const updateProfileSchema = profileFieldsSchema;

export const skillAssignmentSchema = z.object({
  skill_id: z.string().uuid("Invalid skill."),
  proficiency_level: proficiencySchema.default("intermediate"),
  description: z
    .string()
    .trim()
    .max(LIMITS.skillDescription)
    .optional()
    .nullable(),
});

const skillListSchema = z
  .array(skillAssignmentSchema)
  .min(1, "Add at least one skill.")
  .max(LIMITS.skillsPerType, `You can add up to ${LIMITS.skillsPerType} skills.`)
  .refine(
    (skills) => new Set(skills.map((s) => s.skill_id)).size === skills.length,
    "Each skill can only be added once per list.",
  );

export const onboardingSchema = profileFieldsSchema.extend({
  teach_skills: skillListSchema,
  learn_skills: skillListSchema,
});

export const skillCreateSchema = z.object({
  name: z.string().trim().min(2, "Skill name is too short.").max(60),
  category: z.string().trim().min(2).max(40).default("General"),
});

export const connectionRequestSchema = z.object({
  recipient_id: z.string().uuid(),
  message: z
    .string()
    .trim()
    .max(LIMITS.requestMessage, `Message must be at most ${LIMITS.requestMessage} characters.`)
    .optional()
    .nullable(),
});

export const reviewSchema = z.object({
  session_id: z.string().uuid(),
  rating: z
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Choose 1 to 5 stars.")
    .max(5, "Choose 1 to 5 stars."),
  comment: z
    .string()
    .trim()
    .max(LIMITS.reviewComment, `Review must be at most ${LIMITS.reviewComment} characters.`)
    .optional()
    .nullable(),
});

export const searchFiltersSchema = z.object({
  query: z.string().trim().max(80).optional(),
  skill: z.string().trim().max(60).optional(),
  category: z.string().trim().max(40).optional(),
  proficiency: proficiencySchema.optional(),
  language: z.string().trim().max(40).optional(),
  learning_mode: learningModeSchema.optional(),
});

export type SearchFilters = z.infer<typeof searchFiltersSchema>;

export const authEmailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.");
export const authPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password is too long.");

export const signUpSchema = z.object({
  email: authEmailSchema,
  password: authPasswordSchema,
  display_name: displayNameSchema.optional(),
});

export const signInSchema = z.object({
  email: authEmailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const resetPasswordSchema = z.object({
  email: authEmailSchema,
});

export const publicProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string().nullable(),
  display_name: z.string().nullable(),
  bio: z.string().nullable(),
  avatar_url: z.string().nullable(),
  preferred_language: z.string().nullable(),
  learning_mode: learningModeSchema.nullable(),
  created_at: z.string(),
});

export const matchedSkillSchema = z.object({
  name: z.string(),
  type: z.enum(["teach", "learn"]),
  proficiency_level: proficiencySchema.optional(),
});

export const profileRatingSchema = z.object({
  user_id: z.string().uuid(),
  rating_count: z.number(),
  average_rating: z.number(),
  last_review_at: z.string().nullable(),
});

export const matchResultSchema = z.object({
  candidate_id: z.string().uuid(),
  score: z.number().min(0).max(100),
  reason: z.string().min(1).max(400),
  matched_skills: z.array(z.string()).max(12),
  profile: publicProfileSchema,
  teach_skills: z.array(matchedSkillSchema),
  learn_skills: z.array(matchedSkillSchema),
  rating: profileRatingSchema.nullable().optional(),
});

export const recommendationResponseSchema = z.object({
  matches: z.array(matchResultSchema),
  source: z.enum(["ai", "fallback", "cache"]),
  generated_at: z.string(),
});

export type RecommendationResponseParsed = z.infer<typeof recommendationResponseSchema>;

/** The structured JSON we request from Gemini. Strict, minimal, no PII. */
export const geminiRecommendationSchema = z.object({
  matches: z
    .array(
      z.object({
        candidate_id: z.string().uuid(),
        score: z.number().min(0).max(100),
        reason: z.string().min(3).max(280),
        matched_skills: z.array(z.string().min(1).max(60)).max(6),
      }),
    )
    .max(60),
});

export type GeminiRecommendation = z.infer<typeof geminiRecommendationSchema>;
