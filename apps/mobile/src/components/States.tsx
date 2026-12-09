import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

export function LoadingState({ message = 'Loading…' }: { message?: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flex: 1,
        minHeight: 220,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.md,
      }}
    >
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText variant="small" tone="muted">
        {message}
      </AppText>
    </View>
  );
}

export function EmptyState({
  icon = 'search',
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.xxxl,
        paddingHorizontal: spacing.lg,
        gap: spacing.md,
        width: '100%',
        maxWidth: 420,
        alignSelf: 'center',
        flex: 1,
        minHeight: 260,
      }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: radius.pill,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} size={30} color={colors.primary} />
      </View>
      <AppText variant="h3" center>
        {title}
      </AppText>
      {message ? (
        <AppText variant="small" tone="muted" center style={{ maxWidth: 320 }}>
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} variant="secondary" style={{ marginTop: spacing.xs }} />
      ) : null}
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
  title = 'Something went wrong',
}: {
  message?: string | null;
  onRetry?: () => void;
  title?: string;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.xxxl,
        paddingHorizontal: spacing.lg,
        gap: spacing.md,
        width: '100%',
        maxWidth: 420,
        alignSelf: 'center',
        flex: 1,
        minHeight: 260,
      }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: radius.pill,
          backgroundColor: colors.dangerMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="alert-circle" size={28} color={colors.danger} />
      </View>
      <AppText variant="h3" center>
        {title}
      </AppText>
      <AppText variant="small" tone="muted" center style={{ maxWidth: 320 }}>
        {message ?? 'Please try again.'}
      </AppText>
      {onRetry ? (
        <Button
          title="Try again"
          onPress={onRetry}
          variant="secondary"
          leftIcon="refresh"
          style={{ marginTop: spacing.xs }}
        />
      ) : null}
    </View>
  );
}
