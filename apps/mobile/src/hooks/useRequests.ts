import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ConnectionRequest, PublicProfile } from '@skillswap/shared';
import { getSupabase } from '../lib/supabase';

export interface RequestWithProfile extends ConnectionRequest {
  other: PublicProfile | null;
}

async function fetchProfilesByIds(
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

function attachProfiles(
  requests: ConnectionRequest[],
  profiles: Map<string, PublicProfile>,
  myId: string,
): RequestWithProfile[] {
  return requests.map(request => {
    const otherId =
      request.requester_id === myId
        ? request.recipient_id
        : request.requester_id;
    return { ...request, other: profiles.get(otherId) ?? null };
  });
}

export function useIncomingRequests(myId: string | null) {
  return useQuery({
    queryKey: ['requests', 'incoming', myId],
    enabled: Boolean(myId),
    queryFn: async (): Promise<RequestWithProfile[]> => {
      const { data, error } = await getSupabase()
        .from('connection_requests')
        .select('*')
        .eq('recipient_id', myId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as ConnectionRequest[];
      const profiles = await fetchProfilesByIds([
        ...new Set(rows.map(row => row.requester_id)),
      ]);
      return attachProfiles(rows, profiles, myId!);
    },
  });
}

export function useSentRequests(myId: string | null) {
  return useQuery({
    queryKey: ['requests', 'sent', myId],
    enabled: Boolean(myId),
    queryFn: async (): Promise<RequestWithProfile[]> => {
      const { data, error } = await getSupabase()
        .from('connection_requests')
        .select('*')
        .eq('requester_id', myId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as ConnectionRequest[];
      const profiles = await fetchProfilesByIds([
        ...new Set(rows.map(row => row.recipient_id)),
      ]);
      return attachProfiles(rows, profiles, myId!);
    },
  });
}

export function useRespondToRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      requestId,
      status,
    }: {
      requestId: string;
      status: 'accepted' | 'rejected' | 'cancelled';
    }) => {
      const { error } = await getSupabase()
        .from('connection_requests')
        .update({ status })
        .eq('id', requestId);
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['requests'] });
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useSendConnectionRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      recipientId,
      message,
    }: {
      recipientId: string;
      message: string | null;
    }) => {
      const { data, error } = await getSupabase().auth.getUser();
      if (error || !data.user) throw new Error('You are not signed in.');
      const { error: insertError } = await getSupabase()
        .from('connection_requests')
        .insert({
          requester_id: data.user.id,
          recipient_id: recipientId,
          message,
          status: 'pending',
        });
      if (insertError) throw insertError;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
  });
}
