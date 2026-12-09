import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  title: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: IconName;
  rightIcon?: IconName;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const { colors, radius, spacing, fontSize, fontWeight, shadow } = useTheme();
  const isDisabled = disabled || loading;

  const heights: Record<Size, number> = { sm: 40, md: 50, lg: 56 };
  const paddings: Record<Size, number> = { sm: spacing.md, md: spacing.lg, lg: spacing.xl };
  const textSizes: Record<Size, number> = {
    sm: fontSize.small,
    md: fontSize.body,
    lg: fontSize.bodyLarge,
  };

  const backgrounds: Record<Variant, string> = {
    primary: colors.primary,
    secondary: colors.primaryMuted,
    outline: 'transparent',
    ghost: 'transparent',
    danger: colors.danger,
  };
  const textColors: Record<Variant, string> = {
    primary: colors.primaryText,
    secondary: colors.primary,
    outline: colors.primary,
    ghost: colors.primary,
    danger: '#FFFFFF',
  };

  const border =
    variant === 'outline'
      ? { borderWidth: 1.5, borderColor: colors.borderStrong }
      : variant === 'secondary'
        ? { borderWidth: 1, borderColor: colors.primaryMuted }
        : {};

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: heights[size],
          paddingHorizontal: paddings[size],
          borderRadius: radius.lg,
          backgroundColor: backgrounds[variant],
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        border,
        variant === 'primary' ? shadow.button : {},
        style,
      ]}
      {...rest}
    >
      <View style={[styles.content, { gap: spacing.sm }]}>
        {loading ? (
          <ActivityIndicator size="small" color={textColors[variant]} />
        ) : (
          leftIcon && <Icon name={leftIcon} size={size === 'sm' ? 16 : 18} color={textColors[variant]} />
        )}
        <AppText
          style={{
            color: textColors[variant],
            fontSize: textSizes[size],
            fontWeight: fontWeight.semibold,
          }}
        >
          {title}
        </AppText>
        {!loading && rightIcon ? (
          <Icon name={rightIcon} size={size === 'sm' ? 16 : 18} color={textColors[variant]} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
