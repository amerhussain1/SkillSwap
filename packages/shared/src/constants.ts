export const APP_NAME = "SkillSwap";
export const APP_SCHEME = "skillswap";

export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
export const E164_REGEX = /^\+[1-9]\d{7,14}$/;

export const LIMITS = {
  displayName: 60,
  bio: 500,
  username: 30,
  requestMessage: 300,
  skillDescription: 300,
  reviewComment: 1000,
  skillsPerType: 12,
  recommendationCandidates: 40,
  recommendationsPerPage: 12,
} as const;

export const SKILL_TYPES = ["teach", "learn"] as const;
export type SkillType = (typeof SKILL_TYPES)[number];

export const PROFICIENCY_LEVELS = [
  "beginner",
  "intermediate",
  "advanced",
  "expert",
] as const;
export type ProficiencyLevel = (typeof PROFICIENCY_LEVELS)[number];

export const LEARNING_MODES = ["online", "in_person", "either"] as const;
export type LearningMode = (typeof LEARNING_MODES)[number];

export const CONNECTION_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "cancelled",
] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

export const SESSION_STATUSES = ["in_progress", "completed"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  "connection_request_received",
  "connection_request_accepted",
  "connection_request_rejected",
  "connection_request_cancelled",
  "completion_confirmed",
  "rating_available",
  "review_received",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const SKILL_CATEGORIES = [
  "Technology",
  "Languages",
  "Music",
  "Arts & Design",
  "Business",
  "Academics",
  "Cooking",
  "Fitness & Sports",
  "Crafts",
  "Life Skills",
  "General",
] as const;

export const PROFICIENCY_LABELS: Record<ProficiencyLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
};

export const LEARNING_MODE_LABELS: Record<LearningMode, string> = {
  online: "Online",
  in_person: "In person",
  either: "Online or in person",
};

export const COMMON_LANGUAGES = [
  "English",
  "Urdu",
  "Arabic",
  "Hindi",
  "Spanish",
  "French",
  "German",
  "Mandarin",
  "Portuguese",
  "Turkish",
  "Bengali",
  "Other",
] as const;
