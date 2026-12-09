import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { formatRelativeTime } from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import {
  useIncomingRequests,
  useRespondToRequest,
  useSentRequests,
  type RequestWithProfile,
} from '../hooks/useRequests';
import { toUserMessage } from '../lib/errors';
import type { MainTabScreenProps } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Avatar } from '../components/Avatar';
import { Badge, type BadgeStatus } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { Notice } from '../components/Notice';
import { SectionHeader } from '../components/SectionHeader';
import { EmptyState, ErrorState } from '../components/States';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../theme/ThemeProvider';

type Props = MainTabScreenProps<'Requests'>;
type Tab = 'incoming' | 'sent';

function RequestCard({
  request,
  tab,
  onAccept,
  onReject,
  onCancel,
  busy,
}: {
  request: RequestWithProfile;
  tab: Tab;
  onAccept?: () => void;
  onReject?: () => void;
  onCancel?: () => void;
  busy: boolean;
}) {
  const { spacing } = useTheme();
  const other = request.other;
  const name = other?.display_name ?? 'SkillSwap member';
  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <View
          style={{
            flexDirection: 'row',
            gap: spacing.md,
            alignItems: 'center',
          }}
        >
          <Avatar name={name} uri={other?.avatar_url} size={48} />
          <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
            <AppText variant="h3" numberOfLines={2}>
              {name}
            </AppText>
            {other?.username ? (
              <AppText variant="caption" tone="muted">
                @{other.username}
              </AppText>
            ) : null}
            <AppText variant="caption" tone="muted">
              {formatRelativeTime(request.created_at)}
            </AppText>
          </View>
          <Badge status={request.status as BadgeStatus} />
        </View>
        {request.message ? (
          <AppText variant="small" tone="secondary">
            “{request.message}”
          </AppText>
        ) : null}
        {request.status === 'pending' && tab === 'incoming' ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Accept"
                onPress={onAccept}
                loading={busy}
                fullWidth
                size="sm"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Decline"
                variant="outline"
                onPress={onReject}
                loading={busy}
                fullWidth
                size="sm"
              />
            </View>
          </View>
        ) : null}
        {request.status === 'pending' && tab === 'sent' ? (
          <Button
            title="Cancel request"
            variant="danger"
            size="sm"
            onPress={onCancel}
            loading={busy}
          />
        ) : null}
        {request.status !== 'pending' && request.responded_at ? (
          <AppText variant="caption" tone="muted">
            Responded {formatRelativeTime(request.responded_at)}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}

export function RequestsScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { userId } = useAuth();
  const [tab, setTab] = useState<Tab>('incoming');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const incoming = useIncomingRequests(userId);
  const sent = useSentRequests(userId);
  const respond = useRespondToRequest();

  const active = tab === 'incoming' ? incoming : sent;
  const pending = useMemo(
    () => (active.data ?? []).filter(request => request.status === 'pending'),
    [active.data],
  );
  const decided = useMemo(
    () => (active.data ?? []).filter(request => request.status !== 'pending'),
    [active.data],
  );

  const act = async (
    requestId: string,
    status: 'accepted' | 'rejected' | 'cancelled',
  ) => {
    setError(null);
    setFeedback(null);
    try {
      await respond.mutateAsync({ requestId, status });
      setFeedback(
        status === 'accepted'
          ? 'Connection accepted. You can now view contact details from the Connections tab.'
          : status === 'rejected'
          ? 'Request declined.'
          : 'Request cancelled.',
      );
    } catch (err) {
      setError(toUserMessage(err));
    }
  };

  return (
    <Screen
      refreshing={active.isFetching}
      onRefresh={() => {
        active.refetch();
      }}
    >
      <ScreenHeader
        title="Requests"
        subtitle="Connection requests you received and sent."
        large
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Chip
          label={`Incoming (${
            (incoming.data ?? []).filter(r => r.status === 'pending').length
          } pending)`}
          selected={tab === 'incoming'}
          onPress={() => setTab('incoming')}
        />
        <Chip
          label="Sent"
          selected={tab === 'sent'}
          onPress={() => setTab('sent')}
        />
      </View>
      {feedback ? <Notice variant="success" message={feedback} /> : null}
      {error ? <Notice variant="error" message={error} /> : null}

      {active.isLoading ? (
        <SkeletonList count={3} />
      ) : active.isError ? (
        <ErrorState
          message={toUserMessage(active.error)}
          onRetry={() => {
            active.refetch();
          }}
        />
      ) : (active.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon="inbox"
          title={
            tab === 'incoming' ? 'No incoming requests' : 'No sent requests'
          }
          message={
            tab === 'incoming'
              ? 'When someone wants to connect with you, their request will show up here.'
              : 'Find someone on Home or Search and send them a connection request.'
          }
          actionLabel={tab === 'sent' ? 'Find people' : undefined}
          onAction={
            tab === 'sent' ? () => navigation.navigate('Search') : undefined
          }
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {pending.length > 0 ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title="Pending" />
              {pending.map(request => (
                <RequestCard
                  key={request.id}
                  request={request}
                  tab={tab}
                  busy={respond.isPending}
                  onAccept={() => {
                    act(request.id, 'accepted');
                  }}
                  onReject={() => {
                    act(request.id, 'rejected');
                  }}
                  onCancel={() => {
                    act(request.id, 'cancelled');
                  }}
                />
              ))}
            </View>
          ) : null}
          {decided.length > 0 ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title="Decided" />
              {decided.map(request => (
                <RequestCard
                  key={request.id}
                  request={request}
                  tab={tab}
                  busy={false}
                />
              ))}
            </View>
          ) : null}
        </View>
      )}
    </Screen>
  );
}
