import React from 'react';
import { View } from 'react-native';
import {
  LEARNING_MODE_LABELS,
  formatRelativeTime,
  ratingLabel,
} from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import { useDashboard } from '../hooks/useDashboard';
import { useUserSkills } from '../hooks/useSkills';
import { toUserMessage } from '../lib/errors';
import type { MainTabScreenProps } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { RatingStars } from '../components/RatingStars';
import { SectionHeader } from '../components/SectionHeader';
import { SkillTag } from '../components/SkillTag';
import { StatCard } from '../components/StatCard';
import { EmptyState, ErrorState } from '../components/States';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../theme/ThemeProvider';
import { useResponsive } from '../theme/responsive';

type Props = MainTabScreenProps<'Dashboard'>;

export function DashboardScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { profileAvatar } = useResponsive();
  const { profile, userId } = useAuth();
  const mySkills = useUserSkills(userId);
  const dashboard = useDashboard(userId);

  const teach = (mySkills.data ?? []).filter(
    item => item.skill_type === 'teach',
  );
  const learn = (mySkills.data ?? []).filter(
    item => item.skill_type === 'learn',
  );
  const stats = dashboard.data;

  return (
    <Screen
      refreshing={dashboard.isFetching || mySkills.isFetching}
      onRefresh={() => {
        dashboard.refetch();
        mySkills.refetch();
      }}
    >
      <ScreenHeader
        title="My profile"
        subtitle="Your dashboard, skills and reviews."
        large
      />

      <Card>
        <View style={{ gap: spacing.md }}>
          <View
            style={{
              flexDirection: 'row',
              gap: spacing.md,
              alignItems: 'center',
            }}
          >
            <Avatar
              name={profile?.display_name}
              uri={profile?.avatar_url}
              size={profileAvatar}
            />
            <View style={{ flex: 1, flexShrink: 1, minWidth: 0, gap: 2 }}>
              <AppText variant="h2" numberOfLines={2}>
                {profile?.display_name ?? 'SkillSwap member'}
              </AppText>
              {profile?.username ? (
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
                  rating={stats?.averageRating ?? 0}
                  count={stats?.reviewCount}
                  size={16}
                />
                <AppText variant="small" tone="muted">
                  {stats && stats.reviewCount > 0
                    ? `${ratingLabel(stats.averageRating)} · ${
                        stats.reviewCount
                      } review${stats.reviewCount === 1 ? '' : 's'}`
                    : 'No reviews yet'}
                </AppText>
              </View>
            </View>
          </View>
          {profile?.bio ? (
            <AppText variant="body">{profile.bio}</AppText>
          ) : null}
          <AppText variant="caption" tone="muted">
            {[
              profile?.preferred_language,
              profile?.learning_mode
                ? LEARNING_MODE_LABELS[profile.learning_mode]
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Edit profile"
                variant="outline"
                size="sm"
                onPress={() => navigation.navigate('EditProfile')}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Manage skills"
                variant="outline"
                size="sm"
                onPress={() => navigation.navigate('ManageSkills')}
                fullWidth
              />
            </View>
          </View>
        </View>
      </Card>

      {dashboard.isLoading ? (
        <SkeletonList count={2} />
      ) : dashboard.isError ? (
        <ErrorState
          message={toUserMessage(dashboard.error)}
          onRetry={() => {
            dashboard.refetch();
          }}
        />
      ) : stats ? (
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}
        >
          <StatCard
            label="Connections"
            value={stats.connectionsCount}
            icon="users"
          />
          <StatCard
            label="Completed exchanges"
            value={stats.completedSessions}
            icon="check-circle"
            tone="success"
          />
          <StatCard
            label="Pending requests"
            value={stats.pendingIncoming + stats.pendingSent}
            icon="inbox"
            tone="accent"
          />
          <StatCard label="Skills I teach" value={teach.length} icon="award" />
        </View>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader
          title="Skills I teach"
          actionLabel="Manage"
          onAction={() => navigation.navigate('ManageSkills')}
        />
        {teach.length > 0 ? (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}
          >
            {teach.map(item => (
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
            No teach skills yet.
          </AppText>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader
          title="Skills I want to learn"
          actionLabel="Manage"
          onAction={() => navigation.navigate('ManageSkills')}
        />
        {learn.length > 0 ? (
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}
          >
            {learn.map(item => (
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
            No learn skills yet.
          </AppText>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Reviews I received" />
        {stats && stats.receivedReviews.length > 0 ? (
          stats.receivedReviews.map(review => (
            <Card key={review.id}>
              <View style={{ gap: spacing.xs }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <AppText
                    variant="small"
                    weight="semibold"
                    numberOfLines={1}
                    style={{ flex: 1, flexShrink: 1, minWidth: 0 }}
                  >
                    {review.reviewer_name ?? 'A member'}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    {formatRelativeTime(review.created_at)}
                  </AppText>
                </View>
                <RatingStars rating={review.rating} size={16} />
                {review.comment ? (
                  <AppText variant="small" tone="secondary">
                    “{review.comment}”
                  </AppText>
                ) : null}
              </View>
            </Card>
          ))
        ) : (
          <EmptyState
            icon="star"
            title="No reviews yet"
            message="Complete an exchange with a connection and your partner can review you."
          />
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            title="Notifications"
            variant="secondary"
            leftIcon="bell"
            onPress={() => navigation.navigate('Notifications')}
            fullWidth
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Settings"
            variant="secondary"
            leftIcon="settings"
            onPress={() => navigation.navigate('Settings')}
            fullWidth
          />
        </View>
      </View>
    </Screen>
  );
}
