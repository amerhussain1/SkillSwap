// Admin data access. EVERY admin read/write goes through the admin_*
// security-definer RPCs defined in
// supabase/migrations/20261207090300_admin_functions.sql. Those functions
// check is_admin(auth.uid()) server-side, so a non-admin caller gets a
// "not authorized" error even if they bypass the UI. This app never queries
// the tables directly from the browser, and never receives phone numbers:
// no admin RPC returns phone_e164.
//
// Types: where @skillswap/shared matches the RPC payload it is reused as
// the base type; where the shared type diverges from the actual RPC shape
// (see the notes below) a local RPC-exact type is defined instead. The
// shared package owners should be told about the drift — see
// ADMIN_BOOTSTRAP.md "Known type drift".

import type {
  AdminAuditRow as SharedAdminAuditRow,
  AdminRequestRow as SharedAdminRequestRow,
  AdminReviewRow as SharedAdminReviewRow,
  AdminUserRow as SharedAdminUserRow,
} from "@skillswap/shared";
import type { SupabaseClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// RPC-exact result shapes
// ---------------------------------------------------------------------------

// NOTE (type drift): @skillswap/shared AdminStats describes fields the
// admin_stats() RPC does not return (total_skills, catalog_skills,
// accepted_requests, total_connections, in_progress_sessions,
// total_reviews, onboarding_users). The RPC actually returns the fields
// below, so the dashboard uses this local shape.
export interface AdminStats {
  total_users: number;
  active_users: number;
  onboarded_users: number;
  pending_requests: number;
  accepted_connections: number;
  completed_sessions: number;
  reviews_count: number;
  average_rating: number;
  requests_today: number;
  completions_today: number;
  generated_at: string;
}

// admin_list_users() returns everything in SharedAdminUserRow plus
// updated_at, so the shared type is reused as the base.
export type AdminUserRow = SharedAdminUserRow & {
  updated_at: string;
};

// admin_list_requests() returns the shared fields plus the message and
// both participant ids/usernames.
export type AdminRequestRow = SharedAdminRequestRow & {
  message: string | null;
  requester_id: string;
  recipient_id: string;
  requester_username: string | null;
  recipient_username: string | null;
};

// NOTE (type drift): @skillswap/shared AdminSessionRow describes
// requester_confirmed/recipient_confirmed as booleans, but
// admin_list_sessions() returns requester_confirmed_at /
// recipient_confirmed_at timestamps (plus connection_id and updated_at).
// Local RPC-exact shape is used.
export interface AdminSessionRow {
  id: string;
  connection_id: string;
  status: string;
  requester_id: string;
  recipient_id: string;
  requester_confirmed_at: string | null;
  recipient_confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  requester_name: string | null;
  requester_username: string | null;
  recipient_name: string | null;
  recipient_username: string | null;
}

// admin_list_reviews() returns the shared fields plus ids and usernames.
export type AdminReviewRow = SharedAdminReviewRow & {
  session_id: string;
  reviewer_id: string;
  reviewee_id: string;
  reviewer_username: string | null;
  reviewee_username: string | null;
};

// admin_list_audit() returns the shared fields plus actor_id and
// actor_username.
export type AdminAuditRow = SharedAdminAuditRow & {
  actor_id: string;
  actor_username: string | null;
};

export interface Paginated<T> {
  rows: T[];
  total: number;
  limit: number;
  offset: number;
}

// ---------------------------------------------------------------------------
// RPC helpers (server components call these with the server client; the
// users page toggle calls admin_set_user_active from the browser client —
// the RPC enforces the admin check either way).
// ---------------------------------------------------------------------------

export class AdminRpcError extends Error {
  readonly isNotAuthorized: boolean;

  constructor(message: string) {
    super(message);
    this.name = "AdminRpcError";
    this.isNotAuthorized = /not authorized/i.test(message);
  }
}

function toError(error: { message: string } | null): AdminRpcError | null {
  return error ? new AdminRpcError(error.message) : null;
}

export async function fetchAdminStats(
  supabase: SupabaseClient,
): Promise<AdminStats> {
  const { data, error } = await supabase.rpc("admin_stats");
  const rpcError = toError(error);
  if (rpcError) throw rpcError;
  if (!data || typeof data !== "object") {
    throw new AdminRpcError("admin_stats() returned an unexpected result.");
  }
  return data as AdminStats;
}

export async function fetchAdminUsers(
  supabase: SupabaseClient,
  opts: { search?: string; page?: number; pageSize?: number },
): Promise<Paginated<AdminUserRow>> {
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const { data, error } = await supabase.rpc("admin_list_users", {
    p_search: opts.search?.trim() ? opts.search.trim() : null,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  const rpcError = toError(error);
  if (rpcError) throw rpcError;
  if (!data || typeof data !== "object") {
    throw new AdminRpcError(
      "admin_list_users() returned an unexpected result.",
    );
  }
  return data as Paginated<AdminUserRow>;
}

export async function fetchAdminRequests(
  supabase: SupabaseClient,
  opts: { status?: string; page?: number; pageSize?: number },
): Promise<Paginated<AdminRequestRow>> {
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const { data, error } = await supabase.rpc("admin_list_requests", {
    p_status: opts.status?.trim() ? opts.status.trim() : null,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  const rpcError = toError(error);
  if (rpcError) throw rpcError;
  if (!data || typeof data !== "object") {
    throw new AdminRpcError(
      "admin_list_requests() returned an unexpected result.",
    );
  }
  return data as Paginated<AdminRequestRow>;
}

export async function fetchAdminSessions(
  supabase: SupabaseClient,
  opts: { status?: string; page?: number; pageSize?: number },
): Promise<Paginated<AdminSessionRow>> {
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const { data, error } = await supabase.rpc("admin_list_sessions", {
    p_status: opts.status?.trim() ? opts.status.trim() : null,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  const rpcError = toError(error);
  if (rpcError) throw rpcError;
  if (!data || typeof data !== "object") {
    throw new AdminRpcError(
      "admin_list_sessions() returned an unexpected result.",
    );
  }
  return data as Paginated<AdminSessionRow>;
}

export async function fetchAdminReviews(
  supabase: SupabaseClient,
  opts: { page?: number; pageSize?: number },
): Promise<Paginated<AdminReviewRow>> {
  const pageSize = opts.pageSize ?? 25;
  const page = Math.max(1, opts.page ?? 1);
  const { data, error } = await supabase.rpc("admin_list_reviews", {
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  const rpcError = toError(error);
  if (rpcError) throw rpcError;
  if (!data || typeof data !== "object") {
    throw new AdminRpcError(
      "admin_list_reviews() returned an unexpected result.",
    );
  }
  return data as Paginated<AdminReviewRow>;
}

export async function fetchAdminAudit(
  supabase: SupabaseClient,
  opts: { page?: number; pageSize?: number },
): Promise<Paginated<AdminAuditRow>> {
  const pageSize = opts.pageSize ?? 50;
  const page = Math.max(1, opts.page ?? 1);
  const { data, error } = await supabase.rpc("admin_list_audit", {
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  const rpcError = toError(error);
  if (rpcError) throw rpcError;
  if (!data || typeof data !== "object") {
    throw new AdminRpcError(
      "admin_list_audit() returned an unexpected result.",
    );
  }
  return data as Paginated<AdminAuditRow>;
}
