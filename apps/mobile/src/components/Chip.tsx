import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
}

export function Chip({ label, selected = false, onPress, disabled }: ChipProps) {
  const { colors, radius, spacing } = useTheme();

  const body = (
    <View
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 2,
        minHeight: 38,
        borderRadius: radius.pill,
        backgroundColor: selected ? colors.primary : colors.surfaceMuted,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
      }}
    >
      <AppText
        variant="small"
        weight="semibold"
        style={{ color: selected ? colors.primaryText : colors.textSecondary }}
      >
        {label}
      </AppText>
    </View>
  );

  if (!onPress) return body;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => ({ opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}
    >
      {body}
    </Pressable>
  );
}
