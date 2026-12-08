import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { LoadingState } from '../components/States';

export function SplashScreen() {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.md,
      }}
    >
      <Icon name="logo" size={64} color={colors.primary} />
      <AppText variant="h1">SkillSwap</AppText>
      <AppText variant="small" tone="muted">
        Teach what you know. Learn what you love.
      </AppText>
      <LoadingState message="Restoring your session…" />
    </View>
  );
}
