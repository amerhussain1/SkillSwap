import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  LIMITS,
  PROFICIENCY_LABELS,
  PROFICIENCY_LEVELS,
  type ProficiencyLevel,
  type Skill,
} from '@skillswap/shared';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { Notice } from './Notice';
import { OptionPicker, type PickerOption } from './OptionPicker';
import { TextField } from './TextField';

export interface SelectedSkill {
  skill_id: string;
  name: string;
  category: string;
  proficiency_level: ProficiencyLevel;
}

const PROFICIENCY_OPTIONS: PickerOption<ProficiencyLevel>[] =
  PROFICIENCY_LEVELS.map(level => ({
    label: PROFICIENCY_LABELS[level],
    value: level,
  }));

interface SkillPickerProps {
  label: string;
  hint?: string;
  catalogue: Skill[];
  selected: SelectedSkill[];
  onChange: (next: SelectedSkill[]) => void;
  error?: string | null;
}

/**
 * Search the skill catalogue and build a list of skills with a proficiency
 * per skill. Users can only pick skills that exist in the catalogue, so
 * the server's skill checks always pass.
 */
export function SkillPicker({
  label,
  hint,
  catalogue,
  selected,
  onChange,
  error,
}: SkillPickerProps) {
  const { colors, spacing, radius } = useTheme();
  const [query, setQuery] = useState('');

  const selectedIds = useMemo(
    () => new Set(selected.map(item => item.skill_id)),
    [selected],
  );

  const suggestions = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (text.length < 2) return [];
    return catalogue
      .filter(skill => !selectedIds.has(skill.id))
      .filter(
        skill =>
          skill.name.toLowerCase().includes(text) ||
          skill.category.toLowerCase().includes(text),
      )
      .slice(0, 8);
  }, [catalogue, query, selectedIds]);

  const add = (skill: Skill) => {
    if (selected.length >= LIMITS.skillsPerType) return;
    onChange([
      ...selected,
      {
        skill_id: skill.id,
        name: skill.name,
        category: skill.category,
        proficiency_level: 'intermediate',
      },
    ]);
    setQuery('');
  };

  const remove = (skillId: string) => {
    onChange(selected.filter(item => item.skill_id !== skillId));
  };

  const setProficiency = (skillId: string, level: ProficiencyLevel) => {
    onChange(
      selected.map(item =>
        item.skill_id === skillId
          ? { ...item, proficiency_level: level }
          : item,
      ),
    );
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="label" tone={error ? 'danger' : 'secondary'}>
        {label}
      </AppText>
      {hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}

      {selected.length === 0 ? (
        <Notice
          variant="info"
          message="No skills added yet. Search below to add one."
        />
      ) : (
        selected.map(item => (
          <View
            key={item.skill_id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              backgroundColor: colors.surfaceMuted,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
            }}
          >
            <View style={{ flex: 1 }}>
              <AppText variant="body" weight="medium" numberOfLines={1}>
                {item.name}
              </AppText>
              <AppText variant="caption" tone="muted">
                {item.category}
              </AppText>
            </View>
            <View style={{ width: 132 }}>
              <OptionPicker
                value={item.proficiency_level}
                options={PROFICIENCY_OPTIONS}
                onChange={level => setProficiency(item.skill_id, level)}
              />
            </View>
            <Pressable
              onPress={() => remove(item.skill_id)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.name}`}
            >
              <Icon name="x" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
        ))
      )}

      {selected.length < LIMITS.skillsPerType ? (
        <>
          <TextField
            placeholder="Search skills, e.g. Guitar, Python, Urdu…"
            value={query}
            onChangeText={setQuery}
            leftIcon="search"
            returnKeyType="search"
          />
          {query.trim().length >= 2 && suggestions.length === 0 ? (
            <AppText variant="caption" tone="muted">
              No matching skill in the catalogue. Try a different spelling.
            </AppText>
          ) : null}
          <View
            style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}
          >
            {suggestions.map(skill => (
              <Chip
                key={skill.id}
                label={`${skill.name} · ${skill.category}`}
                onPress={() => add(skill)}
              />
            ))}
          </View>
        </>
      ) : (
        <AppText variant="caption" tone="muted">
          You can add up to {LIMITS.skillsPerType} skills here.
        </AppText>
      )}

      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : null}
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
      >
        <Icon name="info" size={14} color={colors.textMuted} />
        <AppText variant="caption" tone="muted">
          {selected.length} of {LIMITS.skillsPerType} selected
        </AppText>
      </View>
    </View>
  );
}
