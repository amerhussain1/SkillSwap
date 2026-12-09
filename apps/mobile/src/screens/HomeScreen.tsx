import React from 'react';
import { View } from 'react-native';
import { useAuth } from '../features/auth/AuthContext';
import { useRecommendations } from '../hooks/useRecommendations';
import { toUserMessage } from '../lib/errors';
import type { MainTabScreenProps } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { MatchCard } from '../components/MatchCard';
import { Notice } from '../components/Notice';
import { EmptyState, ErrorState } from '../components/States';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../theme/ThemeProvider';
import { useResponsive, gridItemStyle } from '../theme/responsive';

type Props = MainTabScreenProps<'Home'>;

export function HomeScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { columns } = useResponsive();
  const { profile } = useAuth();
  const recommendations = useRecommendations();

  const firstName = profile?.display_name?.split(' ')[0] ?? 'there';

  return (
    <Screen
      refreshing={recommendations.isFetching}
      onRefresh={() => {
        recommendations.refetch();
      }}
    >
      <ScreenHeader
        title={`Hi, ${firstName}`}
        subtitle="People whose skills complement yours."
        large
      />

      {recommendations.isLoading ? (
        <SkeletonList count={3} />
      ) : recommendations.isError ? (
        <ErrorState
          message={toUserMessage(recommendations.error)}
          onRetry={() => {
            recommendations.refetch();
          }}
        />
      ) : (recommendations.data?.matches.length ?? 0) === 0 ? (
        <EmptyState
          icon="search"
          title="No matches yet"
          message="We could not find anyone whose skills complement yours right now. Try widening your teach and learn skills, or check back later."
          actionLabel="Browse everyone"
          onAction={() => navigation.navigate('Search')}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {recommendations.data?.source === 'ai' ? (
            <Notice
              variant="info"
              message="Recommended by AI, ranked by how well your teach and learn skills fit together."
            />
          ) : recommendations.data?.source === 'cache' ? (
            <Notice
              variant="info"
              message="Showing your latest saved recommendations."
            />
          ) : (
            <Notice
              variant="info"
              message="Showing skill-based matches. AI recommendations are unavailable right now, so these are ranked by skill overlap, language and learning mode."
            />
          )}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: spacing.md,
            }}
          >
            {recommendations.data?.matches.map(match => (
              <View
                key={match.candidate_id}
                style={gridItemStyle(columns)}
              >
                <MatchCard
                  match={match}
                  onPress={() =>
                    navigation.navigate('MatchDetail', {
                      userId: match.candidate_id,
                    })
                  }
                />
              </View>
            ))}
          </View>
          <Button
            title="Search all members"
            variant="outline"
            onPress={() => navigation.navigate('Search')}
            fullWidth
          />
          <AppText variant="caption" tone="muted" center>
            Phone numbers stay hidden until a connection is accepted.
          </AppText>
        </View>
      )}
    </Screen>
  );
}
