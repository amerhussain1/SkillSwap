import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  LEARNING_MODE_LABELS,
  formatRelativeTime,
  ratingLabel,
} from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import { useUserSkills } from '../hooks/useSkills';
import {
  useRespondToRequest,
  useSendConnectionRequest,
} from '../hooks/useRequests';
import { getSupabase } from '../lib/supabase';
import { toUserMessage } from '../lib/errors';
import { isFullyComplementary } from '../lib/complementarity';
import type { MainStackParamList } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { InfoRow } from '../components/InfoRow';
import { Notice } from '../components/Notice';
import { RatingStars } from '../components/RatingStars';
import { SectionHeader } from '../components/SectionHeader';
import { SkillTag } from '../components/SkillTag';
import { TextField } from '../components/TextField';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useTheme } from '../theme/ThemeProvider';
import { useResponsive } from '../theme/responsive';

type Props = NativeStackScreenProps<MainStackParamList, 'MatchDetail'>;

export function MatchDetailScreen({ route, navigation }: Props) {
  const { spacing } = useTheme();
  const { profileAvatar } = useResponsive();
  const { userId: myId } = useAuth();
  const { userId } = route.params;
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const profileQuery = useQuery({
    queryKey: ['public-profile', userId],
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from('public_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const theirSkills = useUserSkills(userId);
  const mySkills = useUserSkills(myId);

  // Any request or connection between me and this person.
  const relationshipQuery = useQuery({
    queryKey: ['relationship', myId, userId],
    enabled: Boolean(myId),
    queryFn: async () => {
      const client = getSupabase();
      const { data: requests, error: requestsError } = await client
        .from('connection_requests')
        .select('*')
        .or(
          `and(requester_id.eq.${myId!},recipient_id.eq.${userId}),and(requester_id.eq.${userId},recipient_id.eq.${myId!})`,
        )
        .order('created_at', { ascending: false });
      if (requestsError) throw requestsError;
      const { data: connections, error: connectionsError } = await client
        .from('connections')
        .select('*')
        .or(
          `and(user_a_id.eq.${myId!},user_b_id.eq.${userId}),and(user_a_id.eq.${userId},user_b_id.eq.${myId!})`,
        );
      if (connectionsError) throw connectionsError;
      return { requests: requests ?? [], connections: connections ?? [] };
    },
  });

  const sendRequest = useSendConnectionRequest();
  const respond = useRespondToRequest();

  const theirTeach = useMemo(
    () =>
      (theirSkills.data ?? [])
        .filter(item => item.skill_type === 'teach')
        .map(item => item.skill?.name ?? ''),
    [theirSkills.data],
  );
  const theirLearn = useMemo(
    () =>
      (theirSkills.data ?? [])
        .filter(item => item.skill_type === 'learn')
        .map(item => item.skill?.name ?? ''),
    [theirSkills.data],
  );
  const myTeach = useMemo(
    () =>
      (mySkills.data ?? [])
        .filter(item => item.skill_type === 'teach')
        .map(item => item.skill?.name ?? ''),
    [mySkills.data],
  );
  const myLearn = useMemo(
    () =>
      (mySkills.data ?? [])
        .filter(item => item.skill_type === 'learn')
        .map(item => item.skill?.name ?? ''),
    [mySkills.data],
  );
  const complementary = isFullyComplementary(
    { teaches: myTeach, learns: myLearn },
    { teaches: theirTeach, learns: theirLearn },
  );

  const requests = relationshipQuery.data?.requests ?? [];
  const pendingOutgoing = requests.find(
    request => request.status === 'pending' && request.requester_id === myId,
  );
  const pendingIncoming = requests.find(
    request => request.status === 'pending' && request.recipient_id === myId,
  );
  const connection = relationshipQuery.data?.connections[0];
  const lastRequest = requests[0];

  const profile = profileQuery.data;
  const isLoading =
    profileQuery.isLoading ||
    theirSkills.isLoading ||
    relationshipQuery.isLoading;
  const loadError =
    profileQuery.error ?? theirSkills.error ?? relationshipQuery.error;

  const handleSend = async () => {
    setActionError(null);
    setFeedback(null);
    if (message.trim().length > 300) {
      setActionError('Your message must be at most 300 characters.');
      return;
    }
    try {
      await sendRequest.mutateAsync({
        recipientId: userId,
        message: message.trim() ? message.trim() : null,
      });
      setFeedback(
        'Connection request sent. You will be notified when they respond.',
      );
      setMessage('');
      await relationshipQuery.refetch();
    } catch (err) {
      setActionError(toUserMessage(err));
    }
  };

  const handleRespond = async (status: 'accepted' | 'rejected') => {
    if (!pendingIncoming) return;
    setActionError(null);
    try {
      await respond.mutateAsync({ requestId: pendingIncoming.id, status });
      setFeedback(
        status === 'accepted'
          ? 'Connection accepted. You can now view their contact details.'
          : 'Request declined.',
      );
      await relationshipQuery.refetch();
    } catch (err) {
      setActionError(toUserMessage(err));
    }
  };

  const handleCancel = async () => {
    if (!pendingOutgoing) return;
    setActionError(null);
    try {
      await respond.mutateAsync({
        requestId: pendingOutgoing.id,
        status: 'cancelled',
      });
      setFeedback('Your request was cancelled.');
      await relationshipQuery.refetch();
    } catch (err) {
      setActionError(toUserMessage(err));
    }
  };

  if (isLoading) {
    return (
      <Screen>
        <LoadingState message="Loading profile…" />
      </Screen>
    );
  }
  if (loadError) {
    return (
      <Screen>
        <ErrorState
          message={toUserMessage(loadError)}
          onRetry={() => {
            profileQuery.refetch();
            relationshipQuery.refetch();
          }}
        />
      </Screen>
    );
  }
  if (!profile) {
    return (
      <Screen>
        <EmptyState
          icon="user"
          title="Profile not available"
          message="This member may have deactivated their account or not finished onboarding."
          actionLabel="Go back"
          onAction={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  const displayName = profile.display_name ?? 'SkillSwap member';

  return (
    <Screen>
      <ScreenHeader
        title={displayName}
        onBack={() => navigation.goBack()}
        large
      />
      <View style={{ gap: spacing.lg }}>
        <View
          style={{
            flexDirection: 'row',
            gap: spacing.md,
            alignItems: 'center',
          }}
        >
          <Avatar name={displayName} uri={profile.avatar_url} size={profileAvatar} />
          <View style={{ flex: 1, flexShrink: 1, minWidth: 0, gap: 2 }}>
            {profile.username ? (
              <AppText variant="small" tone="muted">
                @{profile.username}
              </AppText>
            ) : null}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: spacing.xs,
              }}
            >
              <RatingStars
                rating={profile.average_rating ?? 0}
                count={profile.review_count}
                size={16}
              />
              <AppText variant="small" tone="muted">
                {profile.review_count > 0
                  ? `${ratingLabel(profile.average_rating)} · ${
                      profile.review_count
                    } review${profile.review_count === 1 ? '' : 's'}`
                  : 'No reviews yet'}
              </AppText>
            </View>
            <AppText variant="caption" tone="muted">
              Member since {formatRelativeTime(profile.created_at)}
            </AppText>
          </View>
        </View>

        {profile.bio ? <AppText variant="body">{profile.bio}</AppText> : null}

        <View style={{ gap: spacing.sm }}>
          {profile.preferred_language ? (
            <InfoRow
              icon="message"
              label="Preferred language"
              value={profile.preferred_language}
            />
          ) : null}
          {profile.learning_mode ? (
            <InfoRow
              icon="book"
              label="Learning mode"
              value={LEARNING_MODE_LABELS[profile.learning_mode]}
            />
          ) : null}
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Teaches" />
          {theirTeach.length > 0 ? (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: spacing.xs,
              }}
            >
              {(theirSkills.data ?? [])
                .filter(item => item.skill_type === 'teach')
                .map(item => (
                  <SkillTag
                    key={item.id}
                    name={item.skill?.name ?? ''}
                    type="teach"
                    proficiency={item.proficiency_level}
                  />
                ))}
            </View>
          ) : (
            <AppText variant="small" tone="muted">
              No teach skills listed.
            </AppText>
          )}
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Wants to learn" />
          {theirLearn.length > 0 ? (
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: spacing.xs,
              }}
            >
              {(theirSkills.data ?? [])
                .filter(item => item.skill_type === 'learn')
                .map(item => (
                  <SkillTag
                    key={item.id}
                    name={item.skill?.name ?? ''}
                    type="learn"
                    proficiency={item.proficiency_level}
                  />
                ))}
            </View>
          ) : (
            <AppText variant="small" tone="muted">
              No learn skills listed.
            </AppText>
          )}
        </View>

        {/* Contact is intentionally never shown here. */}
        <Notice
          variant="info"
          message="Phone and WhatsApp details stay hidden until you are connected. After acceptance they appear on the connection screen."
        />

        {feedback ? <Notice variant="success" message={feedback} /> : null}
        {actionError ? <Notice variant="error" message={actionError} /> : null}

        {connection ? (
          <View style={{ gap: spacing.sm }}>
            <Badge status="accepted" label="Connected" />
            <Button
              title="Open connection"
              leftIcon="users"
              onPress={() =>
                navigation.navigate('ConnectionDetail', {
                  connectionId: connection.id,
                })
              }
              fullWidth
            />
          </View>
        ) : pendingOutgoing ? (
          <View style={{ gap: spacing.sm }}>
            <Badge status="pending" label="Request pending" />
            <AppText variant="small" tone="muted">
              Sent {formatRelativeTime(pendingOutgoing.created_at)}. They have
              not responded yet.
            </AppText>
            <Button
              title="Cancel request"
              variant="danger"
              onPress={handleCancel}
              loading={respond.isPending}
              fullWidth
            />
          </View>
        ) : pendingIncoming ? (
          <View style={{ gap: spacing.sm }}>
            <Badge status="pending" label="They want to connect" />
            {pendingIncoming.message ? (
              <AppText variant="small" tone="secondary">
                “{pendingIncoming.message}”
              </AppText>
            ) : null}
            <Button
              title="Accept connection"
              leftIcon="check"
              onPress={() => handleRespond('accepted')}
              loading={respond.isPending}
              fullWidth
            />
            <Button
              title="Decline"
              variant="outline"
              onPress={() => handleRespond('rejected')}
              loading={respond.isPending}
              fullWidth
            />
          </View>
        ) : (
          <View style={{ gap: spacing.md }}>
            {!complementary ? (
              <Notice
                variant="warning"
                message="You can only connect when the exchange works both ways: they teach something you want to learn, and you teach something they want to learn. Adjust your skills to match, or keep browsing."
              />
            ) : null}
            <TextField
              label="Message (optional)"
              placeholder="Hi! I'd love to swap skills with you."
              multiline
              value={message}
              onChangeText={setMessage}
              hint={`${message.length}/300 characters`}
            />
            <Button
              title="Send connection request"
              leftIcon="send"
              onPress={handleSend}
              loading={sendRequest.isPending}
              disabled={!complementary}
              fullWidth
              size="lg"
            />
            {lastRequest && lastRequest.status !== 'pending' ? (
              <AppText variant="caption" tone="muted" center>
                Last request was {lastRequest.status}{' '}
                {formatRelativeTime(lastRequest.created_at)}.
              </AppText>
            ) : null}
          </View>
        )}
      </View>
    </Screen>
  );
}
