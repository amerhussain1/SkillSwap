import React from 'react';
import { View } from 'react-native';
import { PROFICIENCY_LABELS, type ProficiencyLevel, type SkillType } from '@skillswap/shared';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

interface SkillTagProps {
  name: string;
  type: SkillType;
  proficiency?: ProficiencyLevel;
}

export function SkillTag({ name, type, proficiency }: SkillTagProps) {
  const { colors, radius, spacing } = useTheme();
  const isTeach = type === 'teach';
  const bg = isTeach ? colors.primaryMuted : colors.accentMuted;
  const fg = isTeach ? colors.primary : colors.accent;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        backgroundColor: bg,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm + 2,
        paddingVertical: 4,
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: fg }} />
      <AppText variant="caption" weight="semibold" style={{ color: fg }}>
        {name}
      </AppText>
      {proficiency ? (
        <AppText variant="caption" style={{ color: fg, opacity: 0.75 }}>
          · {PROFICIENCY_LABELS[proficiency]}
        </AppText>
      ) : null}
    </View>
  );
}
