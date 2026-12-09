import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

export type BadgeStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'in_progress'
  | 'completed'
  | 'active'
  | 'inactive'
  | 'teach'
  | 'learn';

const LABELS: Record<BadgeStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  in_progress: 'In progress',
  completed: 'Completed',
  active: 'Active',
  inactive: 'Inactive',
  teach: 'Teaches',
  learn: 'Learns',
};

export function Badge({ status, label }: { status: BadgeStatus; label?: string }) {
  const { colors, radius, spacing } = useTheme();

  const palette: Record<BadgeStatus, { bg: string; fg: string }> = {
    pending: { bg: colors.accentMuted, fg: colors.accent },
    accepted: { bg: colors.successMuted, fg: colors.success },
    completed: { bg: colors.successMuted, fg: colors.success },
    rejected: { bg: colors.dangerMuted, fg: colors.danger },
    cancelled: { bg: colors.surfaceMuted, fg: colors.textMuted },
    in_progress: { bg: colors.primaryMuted, fg: colors.primary },
    active: { bg: colors.successMuted, fg: colors.success },
    inactive: { bg: colors.dangerMuted, fg: colors.danger },
    teach: { bg: colors.primaryMuted, fg: colors.primary },
    learn: { bg: colors.accentMuted, fg: colors.accent },
  };

  const { bg, fg } = palette[status];

  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm + 2,
        paddingVertical: 5,
        alignSelf: 'flex-start',
        flexShrink: 0,
      }}
    >
      <AppText variant="caption" weight="semibold" style={{ color: fg }}>
        {label ?? LABELS[status]}
      </AppText>
    </View>
  );
}
