import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { formatRelativeTime } from '@skillswap/shared';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../hooks/useNotifications';
import { toUserMessage } from '../lib/errors';
import type { MainStackParamList } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { EmptyState, ErrorState } from '../components/States';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../theme/ThemeProvider';

type Props = NativeStackScreenProps<MainStackParamList, 'Notifications'>;

const TYPE_ICONS: Record<string, string> = {
  connection_request_received: 'New connection request',
  connection_request_accepted: 'Connection accepted',
  connection_request_rejected: 'Request declined',
  connection_request_cancelled: 'Request cancelled',
  completion_confirmed: 'Completion confirmed',
  rating_available: 'Ratings unlocked',
  review_received: 'New review',
};

export function NotificationsScreen({ navigation }: Props) {
  const { spacing, colors } = useTheme();
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const [error, setError] = useState<string | null>(null);

  const handlePress = async (id: string, readAt: string | null) => {
    if (readAt) return;
    try {
      await markRead.mutateAsync(id);
    } catch (err) {
      setError(toUserMessage(err));
    }
  };

  const handleMarkAll = async () => {
    setError(null);
    try {
      await markAll.mutateAsync();
    } catch (err) {
      setError(toUserMessage(err));
    }
  };

  const unreadCount = (notifications.data ?? []).filter(
    item => !item.read_at,
  ).length;

  return (
    <Screen
      refreshing={notifications.isFetching}
      onRefresh={() => {
        notifications.refetch();
      }}
    >
      <ScreenHeader
        title="Notifications"
        subtitle="Requests, acceptances, completions and reviews."
        onBack={() => navigation.goBack()}
        large
        right={
          unreadCount > 0 ? (
            <Button
              title="Mark all read"
              variant="secondary"
              size="sm"
              onPress={handleMarkAll}
              loading={markAll.isPending}
            />
          ) : undefined
        }
      />
      {error ? <Notice variant="error" message={error} /> : null}
      {notifications.isLoading ? (
        <SkeletonList count={4} />
      ) : notifications.isError ? (
        <ErrorState
          message={toUserMessage(notifications.error)}
          onRetry={() => {
            notifications.refetch();
          }}
        />
      ) : (notifications.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon="bell"
          title="No notifications yet"
          message="When someone sends you a request, accepts one, or confirms a completion, it will appear here."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {notifications.data?.map(item => (
            <Card
              key={item.id}
              onPress={() => {
                handlePress(item.id, item.read_at);
              }}
              accessibilityLabel={
                item.read_at ? item.title : `Unread: ${item.title}`
              }
            >
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    marginTop: 6,
                    backgroundColor: item.read_at
                      ? colors.border
                      : colors.primary,
                  }}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText
                    variant="small"
                    weight={item.read_at ? 'regular' : 'semibold'}
                  >
                    {item.title}
                  </AppText>
                  <AppText variant="small" tone="secondary">
                    {item.body}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    {TYPE_ICONS[item.type] ?? item.type} ·{' '}
                    {formatRelativeTime(item.created_at)}
                  </AppText>
                </View>
              </View>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
