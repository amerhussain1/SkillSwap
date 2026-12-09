import React, { forwardRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  leftIcon?: IconName;
  rightElement?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  optional?: boolean;
}

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    error,
    hint,
    leftIcon,
    rightElement,
    containerStyle,
    optional,
    secureTextEntry,
    style,
    onFocus,
    onBlur,
    multiline,
    ...rest
  },
  ref,
) {
  const { colors, radius, spacing, fontSize } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(Boolean(secureTextEntry));
  const showToggle = Boolean(secureTextEntry);

  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View style={[{ gap: spacing.xs }, containerStyle]}>
      {label ? (
        <View style={styles.labelRow}>
          <AppText variant="label" tone={error ? 'danger' : 'secondary'}>
            {label}
          </AppText>
          {optional ? (
            <AppText variant="caption" tone="muted">
              Optional
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View
        style={[
          styles.field,
          {
            backgroundColor: colors.inputBackground,
            borderColor,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.md,
            borderWidth: focused ? 2 : 1.5,
            minHeight: multiline ? 104 : 52,
            alignItems: multiline ? 'flex-start' : 'center',
            paddingVertical: multiline ? spacing.md : 0,
          },
        ]}
      >
        {leftIcon ? (
          <Icon name={leftIcon} size={18} color={colors.textMuted} />
        ) : null}
        <TextInput
          ref={ref}
          {...rest}
          multiline={multiline}
          secureTextEntry={showToggle ? hidden : secureTextEntry}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          placeholderTextColor={colors.textMuted}
          style={[
            {
              flex: 1,
              color: colors.text,
              fontSize: fontSize.body,
              paddingVertical: spacing.md,
              textAlignVertical: multiline ? 'top' : 'center',
              minHeight: multiline ? 88 : undefined,
            },
            style,
          ]}
        />
        {showToggle ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <Icon name={hidden ? 'eye' : 'eye-off'} size={20} color={colors.textMuted} />
          </Pressable>
        ) : (
          rightElement
        )}
      </View>
      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    gap: 8,
  },
});
