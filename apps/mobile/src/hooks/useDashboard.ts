import { useQuery } from '@tanstack/react-query';
import type { Review } from '@skillswap/shared';
import { getSupabase } from '../lib/supabase';

export interface ReceivedReview extends Review {
  reviewer_name: string | null;
}

export interface DashboardStats {
  connectionsCount: number;
  completedSessions: number;
  pendingIncoming: number;
  pendingSent: number;
  averageRating: number | null;
  reviewCount: number;
  receivedReviews: ReceivedReview[];
}

export function useDashboard(myId: string | null) {
  return useQuery({
    queryKey: ['dashboard', myId],
    enabled: Boolean(myId),
    queryFn: async (): Promise<DashboardStats> => {
      const client = getSupabase();
      const [
        connectionsResult,
        sessionsResult,
        incomingResult,
        sentResult,
        ratingResult,
        reviewsResult,
      ] = await Promise.all([
        client
          .from('connections')
          .select('*', { count: 'exact', head: true })
          .or(`user_a_id.eq.${myId!},user_b_id.eq.${myId!}`),
        client
          .from('learning_sessions')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'completed')
          .or(`requester_id.eq.${myId!},recipient_id.eq.${myId!}`),
        client
          .from('connection_requests')
          .select('*', { count: 'exact', head: true })
          .eq('recipient_id', myId!)
          .eq('status', 'pending'),
        client
          .from('connection_requests')
          .select('*', { count: 'exact', head: true })
          .eq('requester_id', myId!)
          .eq('status', 'pending'),
        client
          .from('public_profiles')
          .select('average_rating, review_count')
          .eq('id', myId!)
          .maybeSingle(),
        client
          .from('reviews')
          .select('*')
          .eq('reviewee_id', myId!)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);
      for (const result of [
        connectionsResult,
        sessionsResult,
        incomingResult,
        sentResult,
        ratingResult,
        reviewsResult,
      ]) {
        if (result.error) throw result.error;
      }

      const reviews = (reviewsResult.data ?? []) as Review[];
      let receivedReviews: ReceivedReview[] = reviews.map(review => ({
        ...review,
        reviewer_name: null,
      }));
      if (reviews.length > 0) {
        const { data: reviewers } = await client
          .from('public_profiles')
          .select('id, display_name')
          .in('id', [...new Set(reviews.map(review => review.reviewer_id))]);
        const names = new Map(
          (reviewers ?? []).map(row => [row.id, row.display_name]),
        );
        receivedReviews = reviews.map(review => ({
          ...review,
          reviewer_name: names.get(review.reviewer_id) ?? null,
        }));
      }

      return {
        connectionsCount: connectionsResult.count ?? 0,
        completedSessions: sessionsResult.count ?? 0,
        pendingIncoming: incomingResult.count ?? 0,
        pendingSent: sentResult.count ?? 0,
        averageRating: ratingResult.data?.average_rating ?? null,
        reviewCount: ratingResult.data?.review_count ?? 0,
        receivedReviews,
      };
    },
  });
}
