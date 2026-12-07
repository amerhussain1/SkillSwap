import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

type Variant =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bodyLarge'
  | 'body'
  | 'small'
  | 'caption'
  | 'label';

type Tone =
  | 'default'
  | 'secondary'
  | 'muted'
  | 'inverse'
  | 'primary'
  | 'danger'
  | 'success'
  | 'accent';

interface AppTextProps extends TextProps {
  variant?: Variant;
  tone?: Tone;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  center?: boolean;
  style?: TextStyle | TextStyle[];
}

export function AppText({
  variant = 'body',
  tone = 'default',
  weight,
  center,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { colors, fontSize, fontWeight } = useTheme();

  const sizeMap: Record<Variant, number> = {
    display: fontSize.display,
    h1: fontSize.h1,
    h2: fontSize.h2,
    h3: fontSize.h3,
    bodyLarge: fontSize.bodyLarge,
    body: fontSize.body,
    small: fontSize.small,
    caption: fontSize.caption,
    label: fontSize.small,
  };

  const defaultWeight: Record<Variant, TextStyle['fontWeight']> = {
    display: fontWeight.bold,
    h1: fontWeight.bold,
    h2: fontWeight.semibold,
    h3: fontWeight.semibold,
    bodyLarge: fontWeight.regular,
    body: fontWeight.regular,
    small: fontWeight.regular,
    caption: fontWeight.regular,
    label: fontWeight.semibold,
  };

  const toneMap: Record<Tone, string> = {
    default: colors.text,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    inverse: colors.textInverse,
    primary: colors.primary,
    danger: colors.danger,
    success: colors.success,
    accent: colors.accent,
  };

  return (
    <Text
      {...rest}
      style={[
        {
          fontSize: sizeMap[variant],
          lineHeight: Math.round(sizeMap[variant] * 1.4),
          color: toneMap[tone],
          fontWeight: weight ? fontWeight[weight] : defaultWeight[variant],
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
