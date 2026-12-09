import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Variant = 'info' | 'success' | 'error' | 'warning';

export function Notice({
  variant = 'info',
  title,
  message,
}: {
  variant?: Variant;
  title?: string;
  message: string;
}) {
  const { colors, spacing, radius } = useTheme();

  const palette: Record<Variant, { bg: string; fg: string; icon: IconName }> = {
    info: { bg: colors.primaryMuted, fg: colors.primary, icon: 'info' },
    success: { bg: colors.successMuted, fg: colors.success, icon: 'check-circle' },
    error: { bg: colors.dangerMuted, fg: colors.danger, icon: 'alert-circle' },
    warning: { bg: colors.accentMuted, fg: colors.accent, icon: 'alert-circle' },
  };
  const { bg, fg, icon } = palette[variant];

  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing.sm,
        backgroundColor: bg,
        borderRadius: radius.lg,
        padding: spacing.md,
        borderWidth: 1,
        borderColor: bg,
      }}
    >
      <Icon name={icon} size={18} color={fg} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? (
          <AppText variant="small" weight="semibold" style={{ color: fg }}>
            {title}
          </AppText>
        ) : null}
        <AppText variant="small" style={{ color: fg }}>
          {message}
        </AppText>
      </View>
    </View>
  );
}
