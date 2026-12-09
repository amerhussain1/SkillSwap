import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export function StatCard({
  label,
  value,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  icon: IconName;
  tone?: 'primary' | 'accent' | 'success';
}) {
  const { colors, radius, spacing, shadow } = useTheme();
  const toneColor = {
    primary: colors.primary,
    accent: colors.accent,
    success: colors.success,
  }[tone];
  const bg = {
    primary: colors.primaryMuted,
    accent: colors.accentMuted,
    success: colors.successMuted,
  }[tone];

  return (
    <View
      style={{
        flex: 1,
        minWidth: 140,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xl,
        padding: spacing.lg,
        gap: spacing.sm,
        shadowColor: shadow.card.shadowColor,
        shadowOffset: shadow.card.shadowOffset,
        shadowOpacity: shadow.card.shadowOpacity,
        shadowRadius: shadow.card.shadowRadius,
        elevation: shadow.card.elevation,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: radius.sm,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={18} color={toneColor} />
      </View>
      <AppText variant="h2">{value}</AppText>
      <AppText variant="caption" tone="muted" numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}
