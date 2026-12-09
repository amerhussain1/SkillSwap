import React, { useState } from 'react';
import { View } from 'react-native';
import {
  COMMON_LANGUAGES,
  LEARNING_MODE_LABELS,
  LEARNING_MODES,
  PROFICIENCY_LABELS,
  PROFICIENCY_LEVELS,
  SKILL_CATEGORIES,
  ratingLabel,
  type LearningMode,
  type ProficiencyLevel,
} from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import {
  emptyFilters,
  hasActiveFilters,
  useSearchProfiles,
  type SearchFilters,
} from '../hooks/useSearchProfiles';
import { toUserMessage } from '../lib/errors';
import type { MainTabScreenProps } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Notice } from '../components/Notice';
import { OptionPicker } from '../components/OptionPicker';
import { RatingStars } from '../components/RatingStars';
import { SkillTag } from '../components/SkillTag';
import { TextField } from '../components/TextField';
import { EmptyState, ErrorState } from '../components/States';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../theme/ThemeProvider';
import { useResponsive, gridItemStyle } from '../theme/responsive';

type Props = MainTabScreenProps<'Search'>;

export function SearchScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { columns, listAvatar } = useResponsive();
  const { userId } = useAuth();
  const [filters, setFilters] = useState<SearchFilters>(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);
  const results = useSearchProfiles(filters, userId);

  const set = <K extends keyof SearchFilters>(
    key: K,
    value: SearchFilters[K],
  ) => setFilters(prev => ({ ...prev, [key]: value }));

  return (
    <Screen
      refreshing={results.isFetching}
      onRefresh={() => {
        results.refetch();
      }}
    >
      <ScreenHeader
        title="Search members"
        subtitle="Find people by skill, language or learning mode."
        large
      />
      <TextField
        placeholder="Search by name, username or bio…"
        value={filters.query}
        onChangeText={value => set('query', value)}
        leftIcon="search"
        returnKeyType="search"
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Button
          title={showFilters ? 'Hide filters' : 'Filters'}
          variant="secondary"
          size="sm"
          leftIcon="filter"
          onPress={() => setShowFilters(value => !value)}
        />
        {hasActiveFilters(filters) ? (
          <Button
            title="Clear all"
            variant="ghost"
            size="sm"
            onPress={() => setFilters(emptyFilters)}
          />
        ) : null}
      </View>

      {showFilters ? (
        <View style={{ gap: spacing.md }}>
          <TextField
            label="Skill"
            placeholder="e.g. Guitar, Python…"
            value={filters.skill}
            onChangeText={value => set('skill', value)}
            leftIcon="book"
          />
          <OptionPicker
            label="Category"
            value={filters.category || null}
            options={[
              { label: 'Any category', value: '' },
              ...SKILL_CATEGORIES.map(category => ({
                label: category,
                value: category,
              })),
            ]}
            onChange={value => set('category', value)}
          />
          <OptionPicker
            label="Proficiency"
            value={filters.proficiency || null}
            options={[
              { label: 'Any level', value: '' as const },
              ...PROFICIENCY_LEVELS.map((level: ProficiencyLevel) => ({
                label: PROFICIENCY_LABELS[level],
                value: level,
              })),
            ]}
            onChange={value =>
              set('proficiency', value as ProficiencyLevel | '')
            }
          />
          <OptionPicker
            label="Language"
            value={filters.language || null}
            options={[
              { label: 'Any language', value: '' },
              ...COMMON_LANGUAGES.map(language => ({
                label: language,
                value: language,
              })),
            ]}
            onChange={value => set('language', value)}
          />
          <OptionPicker
            label="Learning mode"
            value={filters.learningMode || null}
            options={[
              { label: 'Any mode', value: '' as const },
              ...LEARNING_MODES.map((mode: LearningMode) => ({
                label: LEARNING_MODE_LABELS[mode],
                value: mode,
              })),
            ]}
            onChange={value => set('learningMode', value as LearningMode | '')}
          />
        </View>
      ) : null}

      {results.isLoading ? (
        <SkeletonList count={3} />
      ) : results.isError ? (
        <ErrorState
          message={toUserMessage(results.error)}
          onRetry={() => {
            results.refetch();
          }}
        />
      ) : (results.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon="search"
          title="No members found"
          message="Try a different skill, category or language, or clear the filters to see everyone."
          actionLabel="Clear filters"
          onAction={() => setFilters(emptyFilters)}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          <Notice
            variant="info"
            message={`${results.data?.length} member${
              results.data?.length === 1 ? '' : 's'
            } found. Phone numbers are never shown here — only after an accepted connection.`}
          />
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: spacing.md,
            }}
          >
          {results.data?.map(person => (
            <View
              key={`wrap-${person.id}`}
              style={gridItemStyle(columns)}
            >
            <Card
              key={person.id}
              onPress={() =>
                navigation.navigate('MatchDetail', { userId: person.id })
              }
              accessibilityLabel={`View ${
                person.display_name ?? 'member'
              }'s profile`}
            >
              <View style={{ gap: spacing.sm }}>
                <View
                  style={{
                    flexDirection: 'row',
                    gap: spacing.md,
                    alignItems: 'center',
                  }}
                >
                  <Avatar
                    name={person.display_name}
                    uri={person.avatar_url}
                    size={listAvatar}
                  />
                  <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
                    <AppText variant="h3" numberOfLines={2}>
                      {person.display_name ?? 'SkillSwap member'}
                    </AppText>
                    {person.username ? (
                      <AppText variant="caption" tone="muted">
                        @{person.username}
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
                        rating={person.average_rating ?? 0}
                        count={person.review_count}
                        size={14}
                      />
                      <AppText variant="caption" tone="muted">
                        {person.review_count > 0
                          ? `${ratingLabel(person.average_rating)} (${
                              person.review_count
                            })`
                          : 'New'}
                      </AppText>
                    </View>
                  </View>
                </View>
                {person.bio ? (
                  <AppText variant="small" tone="secondary" numberOfLines={2}>
                    {person.bio}
                  </AppText>
                ) : null}
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: spacing.xs,
                  }}
                >
                  {person.teaches.slice(0, 3).map(skill => (
                    <SkillTag
                      key={`t-${skill.skill_id}`}
                      name={skill.skill?.name ?? ''}
                      type="teach"
                      proficiency={skill.proficiency_level}
                    />
                  ))}
                  {person.learns.slice(0, 3).map(skill => (
                    <SkillTag
                      key={`l-${skill.skill_id}`}
                      name={skill.skill?.name ?? ''}
                      type="learn"
                      proficiency={skill.proficiency_level}
                    />
                  ))}
                </View>
              </View>
            </Card>
            </View>
          ))}
          </View>
        </View>
      )}
    </Screen>
  );
}
