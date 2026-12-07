/**
 * Hand-maintained Supabase schema types matching supabase/migrations.
 * Regenerate after the hosted schema is applied:
 *   supabase gen types typescript --linked > packages/shared/src/database.generated.ts
 * Keep this file in sync until then.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          display_name: string | null;
          bio: string | null;
          avatar_url: string | null;
          phone_e164: string | null;
          preferred_language: string | null;
          learning_mode: Database["public"]["Enums"]["learning_mode"] | null;
          onboarded: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          phone_e164?: string | null;
          preferred_language?: string | null;
          learning_mode?: Database["public"]["Enums"]["learning_mode"] | null;
          onboarded?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          phone_e164?: string | null;
          preferred_language?: string | null;
          learning_mode?: Database["public"]["Enums"]["learning_mode"] | null;
          onboarded?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      skills: {
        Row: {
          id: string;
          name: string;
          slug: string;
          category: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug?: string;
          category?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          category?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_skills: {
        Row: {
          id: string;
          user_id: string;
          skill_id: string;
          skill_type: Database["public"]["Enums"]["skill_type"];
          proficiency_level: Database["public"]["Enums"]["proficiency_level"];
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          skill_id: string;
          skill_type: Database["public"]["Enums"]["skill_type"];
          proficiency_level?: Database["public"]["Enums"]["proficiency_level"];
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          skill_id?: string;
          skill_type?: Database["public"]["Enums"]["skill_type"];
          proficiency_level?: Database["public"]["Enums"]["proficiency_level"];
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      connection_requests: {
        Row: {
          id: string;
          requester_id: string;
          recipient_id: string;
          status: Database["public"]["Enums"]["connection_status"];
          message: string | null;
          created_at: string;
          updated_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          requester_id: string;
          recipient_id: string;
          status?: Database["public"]["Enums"]["connection_status"];
          message?: string | null;
          created_at?: string;
          updated_at?: string;
          responded_at?: string | null;
        };
        Update: {
          id?: string;
          requester_id?: string;
          recipient_id?: string;
          status?: Database["public"]["Enums"]["connection_status"];
          message?: string | null;
          created_at?: string;
          updated_at?: string;
          responded_at?: string | null;
        };
        Relationships: [];
      };
      connections: {
        Row: {
          id: string;
          request_id: string;
          user_a_id: string;
          user_b_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          user_a_id: string;
          user_b_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          user_a_id?: string;
          user_b_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      learning_sessions: {
        Row: {
          id: string;
          connection_id: string;
          requester_id: string;
          recipient_id: string;
          requester_confirmed_at: string | null;
          recipient_confirmed_at: string | null;
          status: Database["public"]["Enums"]["session_status"];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          connection_id: string;
          requester_id: string;
          recipient_id: string;
          requester_confirmed_at?: string | null;
          recipient_confirmed_at?: string | null;
          status?: Database["public"]["Enums"]["session_status"];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          connection_id?: string;
          requester_id?: string;
          recipient_id?: string;
          requester_confirmed_at?: string | null;
          recipient_confirmed_at?: string | null;
          status?: Database["public"]["Enums"]["session_status"];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          session_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          reviewer_id: string;
          reviewee_id: string;
          rating: number;
          comment?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          reviewer_id?: string;
          reviewee_id?: string;
          rating?: number;
          comment?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: Database["public"]["Enums"]["notification_type"];
          title: string;
          body: string;
          data: Json;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: Database["public"]["Enums"]["notification_type"];
          title: string;
          body: string;
          data?: Json;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: Database["public"]["Enums"]["notification_type"];
          title?: string;
          body?: string;
          data?: Json;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_users: {
        Row: {
          user_id: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          target_type: string | null;
          target_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          target_type?: string | null;
          target_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          action?: string;
          target_type?: string | null;
          target_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      match_cache: {
        Row: {
          user_id: string;
          payload: Json;
          source: string;
          generated_at: string;
          expires_at: string;
        };
        Insert: {
          user_id: string;
          payload: Json;
          source?: string;
          generated_at?: string;
          expires_at: string;
        };
        Update: {
          user_id?: string;
          payload?: Json;
          source?: string;
          generated_at?: string;
          expires_at?: string;
        };
        Relationships: [];
      };
      ai_requests: {
        Row: {
          id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_profiles: {
        Row: {
          id: string;
          username: string | null;
          display_name: string | null;
          bio: string | null;
          avatar_url: string | null;
          preferred_language: string | null;
          learning_mode: Database["public"]["Enums"]["learning_mode"] | null;
          created_at: string;
          updated_at: string;
          average_rating: number | null;
          review_count: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      am_i_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_admin: {
        Args: { uid: string };
        Returns: boolean;
      };
      get_connection_contact: {
        Args: { p_connection_id: string };
        Returns: {
          user_id: string;
          display_name: string | null;
          phone_e164: string | null;
        }[];
      };
      confirm_session_completion: {
        Args: { p_session_id: string };
        Returns: Database["public"]["Tables"]["learning_sessions"]["Row"];
      };
      submit_review: {
        Args: {
          p_session_id: string;
          p_rating: number;
          p_comment?: string | null;
        };
        Returns: Database["public"]["Tables"]["reviews"]["Row"];
      };
      mark_notification_read: {
        Args: { p_notification_id: string };
        Returns: undefined;
      };
      mark_all_notifications_read: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      save_onboarding: {
        Args: {
          p_display_name: string;
          p_username: string;
          p_bio: string | null;
          p_phone_e164: string;
          p_preferred_language: string;
          p_learning_mode: Database["public"]["Enums"]["learning_mode"];
          p_teach: Json;
          p_learn: Json;
        };
        Returns: undefined;
      };
      get_my_profile: {
        Args: Record<string, never>;
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      update_my_profile: {
        Args: {
          p_display_name: string;
          p_username: string;
          p_bio: string | null;
          p_phone_e164: string;
          p_preferred_language: string;
          p_learning_mode: Database["public"]["Enums"]["learning_mode"];
          p_avatar_url?: string | null;
        };
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      replace_user_skills: {
        Args: {
          p_skill_type: Database["public"]["Enums"]["skill_type"];
          p_items: Json;
        };
        Returns: undefined;
      };
      admin_stats: {
        Args: Record<string, never>;
        Returns: Json;
      };
      admin_list_users: {
        Args: { p_search?: string; p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      admin_set_user_active: {
        Args: { p_user_id: string; p_is_active: boolean };
        Returns: undefined;
      };
      admin_list_requests: {
        Args: { p_status?: string; p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      admin_list_sessions: {
        Args: { p_status?: string; p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      admin_list_reviews: {
        Args: { p_limit?: number; p_offset?: number };
        Returns: Json;
      };
      admin_list_audit: {
        Args: { p_limit?: number; p_offset?: number };
        Returns: Json;
      };
    };
    Enums: {
      skill_type: "teach" | "learn";
      proficiency_level: "beginner" | "intermediate" | "advanced" | "expert";
      learning_mode: "online" | "in_person" | "either";
      connection_status: "pending" | "accepted" | "rejected" | "cancelled";
      session_status: "in_progress" | "completed";
      notification_type:
        | "connection_request_received"
        | "connection_request_accepted"
        | "connection_request_rejected"
        | "connection_request_cancelled"
        | "completion_confirmed"
        | "rating_available"
        | "review_received";
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
