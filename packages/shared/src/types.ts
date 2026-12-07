import type {
  ConnectionStatus,
  LearningMode,
  NotificationType,
  ProficiencyLevel,
  SessionStatus,
  SkillType,
} from "./constants";

export interface PublicProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  preferred_language: string | null;
  learning_mode: LearningMode | null;
  created_at: string;
}

export interface Profile extends PublicProfile {
  phone_e164: string | null;
  onboarded: boolean;
  is_active: boolean;
  updated_at: string;
}

export interface Skill {
  id: string;
  name: string;
  slug: string;
  category: string;
  created_by: string | null;
  created_at: string;
}

export interface UserSkill {
  id: string;
  user_id: string;
  skill_id: string;
  skill_type: SkillType;
  proficiency_level: ProficiencyLevel;
  description: string | null;
  created_at: string;
  updated_at: string;
  skill?: Skill | null;
}

export interface ConnectionRequest {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: ConnectionStatus;
  message: string | null;
  created_at: string;
  updated_at: string;
  responded_at: string | null;
}

export interface Connection {
  id: string;
  request_id: string;
  user_a_id: string;
  user_b_id: string;
  created_at: string;
}

export interface LearningSession {
  id: string;
  connection_id: string;
  requester_id: string;
  recipient_id: string;
  requester_confirmed_at: string | null;
  recipient_confirmed_at: string | null;
  status: SessionStatus;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  session_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

export interface ProfileRating {
  user_id: string;
  rating_count: number;
  average_rating: number;
  last_review_at: string | null;
}

export interface MatchedSkill {
  name: string;
  type: SkillType;
  proficiency_level?: ProficiencyLevel;
}

export interface MatchResult {
  candidate_id: string;
  score: number;
  reason: string;
  matched_skills: string[];
  profile: PublicProfile;
  teach_skills: MatchedSkill[];
  learn_skills: MatchedSkill[];
  rating?: ProfileRating | null;
}

export type RecommendationSource = "ai" | "fallback" | "cache";

export interface RecommendationResponse {
  matches: MatchResult[];
  source: RecommendationSource;
  generated_at: string;
}

export interface ConnectionContact {
  user_id: string;
  display_name: string | null;
  phone_e164: string;
}

export interface ConnectionWithDetails extends Connection {
  request?: ConnectionRequest | null;
  other_profile?: PublicProfile | null;
  session?: LearningSession | null;
  last_message?: string | null;
}

export interface AdminStats {
  total_users: number;
  active_users: number;
  onboarding_users: number;
  total_skills: number;
  catalog_skills: number;
  pending_requests: number;
  accepted_requests: number;
  total_connections: number;
  completed_sessions: number;
  in_progress_sessions: number;
  total_reviews: number;
  average_rating: number;
}

export interface Paginated<T> {
  rows: T[];
  total: number;
}

export interface AdminUserRow {
  id: string;
  username: string | null;
  display_name: string | null;
  preferred_language: string | null;
  learning_mode: LearningMode | null;
  onboarded: boolean;
  is_active: boolean;
  created_at: string;
  teach_count: number;
  learn_count: number;
  average_rating: number | null;
  review_count: number;
}

export interface AdminRequestRow {
  id: string;
  requester_name: string | null;
  recipient_name: string | null;
  status: ConnectionStatus;
  created_at: string;
  responded_at: string | null;
}

export interface AdminSessionRow {
  id: string;
  requester_name: string | null;
  recipient_name: string | null;
  status: SessionStatus;
  requester_confirmed: boolean;
  recipient_confirmed: boolean;
  created_at: string;
}

export interface AdminReviewRow {
  id: string;
  reviewer_name: string | null;
  reviewee_name: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface AdminAuditRow {
  id: string;
  actor_name: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}
