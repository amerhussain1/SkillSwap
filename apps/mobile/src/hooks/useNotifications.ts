import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppNotification } from '@skillswap/shared';
import { getSupabase } from '../lib/supabase';
import { useAuth } from '../features/auth/AuthContext';

export function useNotifications() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  const list = useQuery({
    queryKey: ['notifications', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<AppNotification[]> => {
      const { data, error } = await getSupabase()
        .from('notifications')
        .select('*')
        .eq('user_id', userId!)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as AppNotification[];
    },
  });

  // Realtime: new notifications (and request changes, which also create
  // notifications) refresh the list and the request/connection screens.
  useEffect(() => {
    if (!userId) return;
    let channel: ReturnType<ReturnType<typeof getSupabase>['channel']> | null =
      null;
    try {
      const client = getSupabase();
      channel = client
        .channel(`notifications-${userId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          () => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] });
            queryClient.invalidateQueries({ queryKey: ['requests'] });
            queryClient.invalidateQueries({ queryKey: ['connections'] });
          },
        )
        .subscribe();
    } catch {
      // Realtime is a bonus; polling via refetch on focus still works.
    }
    return () => {
      if (channel) {
        getSupabase().removeChannel(channel);
      }
    };
  }, [userId, queryClient]);

  return list;
}

export function useUnreadNotifications(): number {
  const { userId } = useAuth();
  const { data } = useQuery({
    queryKey: ['notifications-unread', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<number> => {
      const { count, error } = await getSupabase()
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId!)
        .is('read_at', null);
      if (error) throw error;
      return count ?? 0;
    },
  });
  return data ?? 0;
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await getSupabase().rpc('mark_notification_read', {
        p_notification_id: notificationId,
      });
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await getSupabase().rpc('mark_all_notifications_read');
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
