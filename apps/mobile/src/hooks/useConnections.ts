import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Connection,
  ConnectionContact,
  LearningSession,
  PublicProfile,
  Review,
} from '@skillswap/shared';
import { getSupabase } from '../lib/supabase';

export interface ConnectionWithOther extends Connection {
  other: PublicProfile | null;
  session: LearningSession | null;
}

async function fetchOtherProfiles(
  ids: string[],
): Promise<Map<string, PublicProfile>> {
  const map = new Map<string, PublicProfile>();
  if (ids.length === 0) return map;
  const { data, error } = await getSupabase()
    .from('public_profiles')
    .select('*')
    .in('id', ids);
  if (error) throw error;
  for (const row of data ?? []) {
    map.set(row.id, {
      id: row.id,
      username: row.username,
      display_name: row.display_name,
      bio: row.bio,
      avatar_url: row.avatar_url,
      preferred_language: row.preferred_language,
      learning_mode: row.learning_mode,
      created_at: row.created_at,
    });
  }
  return map;
}

export function useConnections(myId: string | null) {
  return useQuery({
    queryKey: ['connections', myId],
    enabled: Boolean(myId),
    queryFn: async (): Promise<ConnectionWithOther[]> => {
      const client = getSupabase();
      const { data, error } = await client
        .from('connections')
        .select('*')
        .or(`user_a_id.eq.${myId!},user_b_id.eq.${myId!}`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as Connection[];
      if (rows.length === 0) return [];

      const otherIds = rows.map(row =>
        row.user_a_id === myId ? row.user_b_id : row.user_a_id,
      );
      const profiles = await fetchOtherProfiles([...new Set(otherIds)]);
      const { data: sessions, error: sessionsError } = await client
        .from('learning_sessions')
        .select('*')
        .in(
          'connection_id',
          rows.map(row => row.id),
        );
      if (sessionsError) throw sessionsError;
      const sessionByConnection = new Map(
        ((sessions ?? []) as LearningSession[]).map(session => [
          session.connection_id,
          session,
        ]),
      );
      return rows.map(row => ({
        ...row,
        other:
          profiles.get(
            row.user_a_id === myId ? row.user_b_id : row.user_a_id,
          ) ?? null,
        session: sessionByConnection.get(row.id) ?? null,
      }));
    },
  });
}

export interface ConnectionDetail {
  connection: Connection;
  other: PublicProfile | null;
  session: LearningSession | null;
}

export function useConnectionDetail(connectionId: string, myId: string | null) {
  return useQuery({
    queryKey: ['connection-detail', connectionId],
    enabled: Boolean(connectionId && myId),
    queryFn: async (): Promise<ConnectionDetail> => {
      const client = getSupabase();
      const { data, error } = await client
        .from('connections')
        .select('*')
        .eq('id', connectionId)
        .single();
      if (error) throw error;
      const connection = data as Connection;
      const otherId =
        connection.user_a_id === myId
          ? connection.user_b_id
          : connection.user_a_id;
      const profiles = await fetchOtherProfiles([otherId]);
      const { data: session, error: sessionError } = await client
        .from('learning_sessions')
        .select('*')
        .eq('connection_id', connectionId)
        .maybeSingle();
      if (sessionError) throw sessionError;
      return {
        connection,
        other: profiles.get(otherId) ?? null,
        session: (session as LearningSession | null) ?? null,
      };
    },
  });
}

/**
 * Fetches the other participant's phone number. This is the ONLY way the
 * client ever sees a phone number: the RPC verifies an accepted connection
 * server-side and raises otherwise. Never call it for a non-connection.
 */
export function useConnectionContact() {
  return useMutation({
    mutationFn: async (connectionId: string): Promise<ConnectionContact> => {
      const { data, error } = await getSupabase().rpc(
        'get_connection_contact',
        {
          p_connection_id: connectionId,
        },
      );
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.phone_e164)
        throw new Error('No phone number is available for this connection.');
      return {
        user_id: row.user_id,
        display_name: row.display_name,
        phone_e164: row.phone_e164,
      };
    },
  });
}

export function useConfirmSessionCompletion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string): Promise<LearningSession> => {
      const { data, error } = await getSupabase().rpc(
        'confirm_session_completion',
        {
          p_session_id: sessionId,
        },
      );
      if (error) throw error;
      return data as LearningSession;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-detail'] });
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useSubmitReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sessionId,
      rating,
      comment,
    }: {
      sessionId: string;
      rating: number;
      comment: string | null;
    }) => {
      const { data, error } = await getSupabase().rpc('submit_review', {
        p_session_id: sessionId,
        p_rating: rating,
        p_comment: comment,
      });
      if (error) throw error;
      return data as Review;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-detail'] });
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

/** Reviews for one session that involve me (as reviewer or reviewee). */
export function useSessionReviews(
  sessionId: string | null,
  myId: string | null,
) {
  return useQuery({
    queryKey: ['reviews', 'session', sessionId],
    enabled: Boolean(sessionId && myId),
    queryFn: async (): Promise<Review[]> => {
      const { data, error } = await getSupabase()
        .from('reviews')
        .select('*')
        .eq('session_id', sessionId!);
      if (error) throw error;
      return (data ?? []) as Review[];
    },
  });
}
