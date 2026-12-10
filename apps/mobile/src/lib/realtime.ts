import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/AuthContext';
import { debugLog, describeError } from './debugLog';
import { getSupabase } from './supabase';

/**
 * App-wide realtime sync, mounted once while the user is signed in.
 *
 * The server writes a notification row for every connection-request change
 * (received / accepted / rejected / cancelled — see the
 * `tg_connection_requests_notify` trigger), so listening to
 * `notifications` INSERTs plus the `connection_requests` table itself
 * covers every cross-user change. Each event invalidates the affected
 * react-query caches, so requests, connections, notifications, dashboard
 * and search update on screen WITHOUT closing and reopening the app.
 */
export function useRealtimeSync(): void {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    let channel: ReturnType<ReturnType<typeof getSupabase>['channel']> | null =
      null;

    try {
      const client = getSupabase();
      const invalidate = (...keys: string[]) => {
        for (const key of keys) {
          queryClient.invalidateQueries({ queryKey: [key] });
        }
      };
      // A change for me touches all the main screens' caches.
      const invalidateAll = () =>
        invalidate(
          'notifications',
          'requests',
          'connections',
          'dashboard',
          'search-profiles',
        );

      channel = client
        .channel(`sync-${userId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          invalidateAll,
        )
        // postgres_changes filters don't support OR, so subscribe once per
        // side of the request. UPDATE/DELETE cover accept / reject /
        // cancel done by the other party.
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'connection_requests',
            filter: `recipient_id=eq.${userId}`,
          },
          invalidateAll,
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'connection_requests',
            filter: `requester_id=eq.${userId}`,
          },
          invalidateAll,
        )
        // Connections appear/disappear when requests are accepted or a
        // partner deletes their account (row cascades away).
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'connections',
            filter: `user_a_id=eq.${userId}`,
          },
          invalidateAll,
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'connections',
            filter: `user_b_id=eq.${userId}`,
          },
          invalidateAll,
        )
        // Sessions and reviews are RLS-limited to rows the user can see,
        // so no filter is needed — updates cover confirmations and a
        // former partner's account deletion cascading a session/review away.
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'learning_sessions' },
          () => invalidate('connections', 'connection-detail', 'dashboard'),
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'reviews' },
          () => invalidate('dashboard', 'reviews', 'connection-detail'),
        )
        .subscribe(status => {
          debugLog('realtime', `sync channel ${status}`);
        });

      return () => {
        if (channel) {
          getSupabase()
            .removeChannel(channel)
            .catch(() => {
              // Removing on unmount is best-effort.
            });
        }
      };
    } catch (error) {
      debugLog('realtime', `subscribe failed: ${describeError(error)}`);
    }
  }, [userId, queryClient]);
}
