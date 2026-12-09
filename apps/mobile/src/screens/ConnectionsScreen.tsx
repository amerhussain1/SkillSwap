import React from 'react';
import { View } from 'react-native';
import { formatRelativeTime } from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import { useConnections } from '../hooks/useConnections';
import { toUserMessage } from '../lib/errors';
import type { MainTabScreenProps } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState, ErrorState } from '../components/States';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../theme/ThemeProvider';

type Props = MainTabScreenProps<'Connections'>;

export function ConnectionsScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { userId } = useAuth();
  const connections = useConnections(userId);

  return (
    <Screen
      refreshing={connections.isFetching}
      onRefresh={() => {
        connections.refetch();
      }}
    >
      <ScreenHeader
        title="Connections"
        subtitle="People you are connected with. Contact details live on each connection."
        large
      />
      {connections.isLoading ? (
        <SkeletonList count={3} />
      ) : connections.isError ? (
        <ErrorState
          message={toUserMessage(connections.error)}
          onRetry={() => {
            connections.refetch();
          }}
        />
      ) : (connections.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon="users"
          title="No connections yet"
          message="Accept a connection request or send one from Home or Search. Once connected, you can arrange your learning exchange on WhatsApp."
          actionLabel="Find people"
          onAction={() => navigation.navigate('Search')}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {connections.data?.map(connection => {
            const other = connection.other;
            const name = other?.display_name ?? 'SkillSwap member';
            return (
              <Card
                key={connection.id}
                onPress={() =>
                  navigation.navigate('ConnectionDetail', {
                    connectionId: connection.id,
                  })
                }
                accessibilityLabel={`Open connection with ${name}`}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    gap: spacing.md,
                    alignItems: 'center',
                  }}
                >
                  <Avatar name={name} uri={other?.avatar_url} size={48} />
                  <View style={{ flex: 1, flexShrink: 1, minWidth: 0, gap: 2 }}>
                    <AppText variant="h3" numberOfLines={2}>
                      {name}
                    </AppText>
                    {other?.username ? (
                      <AppText variant="caption" tone="muted">
                        @{other.username}
                      </AppText>
                    ) : null}
                    <AppText variant="caption" tone="muted">
                      Connected {formatRelativeTime(connection.created_at)}
                    </AppText>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Badge
                      status={connection.session?.status ?? 'in_progress'}
                    />
                  </View>
                </View>
              </Card>
            );
          })}
          <AppText variant="caption" tone="muted" center>
            Tap a connection to see contact details, confirm completion and
            leave a review.
          </AppText>
          <Button
            title="Find more people to connect with"
            variant="outline"
            leftIcon="search"
            onPress={() => navigation.navigate('Search')}
            fullWidth
          />
        </View>
      )}
    </Screen>
  );
}
