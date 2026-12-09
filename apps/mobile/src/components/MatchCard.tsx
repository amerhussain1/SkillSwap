import React from 'react';
import { View } from 'react-native';
import {
  LEARNING_MODE_LABELS,
  ratingLabel,
  type MatchResult,
} from '@skillswap/shared';
import { useTheme } from '../theme/ThemeProvider';
import { useResponsive } from '../theme/responsive';
import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { Card } from './Card';
import { RatingStars } from './RatingStars';
import { SkillTag } from './SkillTag';

export function MatchCard({
  match,
  onPress,
}: {
  match: MatchResult;
  onPress: () => void;
}) {
  const { colors, spacing } = useTheme();
  const { listAvatar } = useResponsive();
  const { profile } = match;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`View ${profile.display_name ?? 'member'}'s profile`}
    >
      <View style={{ gap: spacing.md }}>
        <View
          style={{
            flexDirection: 'row',
            gap: spacing.md,
            alignItems: 'center',
          }}
        >
          <Avatar
            name={profile.display_name}
            uri={profile.avatar_url}
            size={listAvatar}
          />
          <View style={{ flex: 1, flexShrink: 1, minWidth: 0, gap: 2 }}>
            <AppText variant="h3" numberOfLines={2}>
              {profile.display_name ?? 'SkillSwap member'}
            </AppText>
            {profile.username ? (
              <AppText variant="caption" tone="muted">
                @{profile.username}
              </AppText>
            ) : null}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
              }}
            >
              <RatingStars
                rating={match.rating?.average_rating ?? 0}
                count={match.rating?.rating_count}
                size={14}
              />
              <AppText variant="caption" tone="muted">
                {match.rating
                  ? `${ratingLabel(match.rating.average_rating)} (${
                      match.rating.rating_count
                    })`
                  : 'New'}
              </AppText>
            </View>
          </View>
          <View
            style={{
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 5,
              backgroundColor: colors.primaryMuted,
              flexShrink: 0,
              alignSelf: 'flex-start',
            }}
          >
            <AppText variant="small" weight="bold" tone="primary">
              {match.score}% match
            </AppText>
          </View>
        </View>

        <AppText variant="small" tone="secondary" style={{ lineHeight: 19 }}>
          {match.reason}
        </AppText>

        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}
        >
          {match.teach_skills.slice(0, 4).map(skill => (
            <SkillTag
              key={`t-${skill.name}`}
              name={skill.name}
              type="teach"
              proficiency={skill.proficiency_level}
            />
          ))}
          {match.learn_skills.slice(0, 4).map(skill => (
            <SkillTag
              key={`l-${skill.name}`}
              name={skill.name}
              type="learn"
              proficiency={skill.proficiency_level}
            />
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {profile.preferred_language ? (
            <AppText variant="caption" tone="muted">
              {profile.preferred_language}
            </AppText>
          ) : null}
          {profile.learning_mode ? (
            <AppText variant="caption" tone="muted">
              {LEARNING_MODE_LABELS[profile.learning_mode]}
            </AppText>
          ) : null}
        </View>
      </View>
    </Card>
  );
}
