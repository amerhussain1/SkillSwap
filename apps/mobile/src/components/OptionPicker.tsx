import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon } from './Icon';

export interface PickerOption<T extends string> {
  label: string;
  value: T;
  description?: string;
}

interface OptionPickerProps<T extends string> {
  label?: string;
  value: T | null | undefined;
  options: PickerOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string | null;
  optional?: boolean;
}

export function OptionPicker<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select…',
  disabled,
  error,
  optional,
}: OptionPickerProps<T>) {
  const { colors, radius, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <View style={{ gap: spacing.xs }}>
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
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label ?? 'Select option'}
        style={{
          minHeight: 48,
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: error ? colors.danger : colors.border,
          backgroundColor: colors.inputBackground,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <AppText
          variant="body"
          tone={selected ? 'default' : 'muted'}
          style={{ flex: 1 }}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder}
        </AppText>
        <Icon name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              paddingBottom: insets.bottom + spacing.md,
              maxHeight: '70%',
              width: '100%',
              maxWidth: 640,
              alignSelf: 'center',
            }}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />
            <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
              <AppText variant="h3">{label ?? 'Choose an option'}</AppText>
            </View>
            <FlatList
              data={options}
              keyExtractor={(item) => item.value}
              style={{ paddingHorizontal: spacing.sm }}
              renderItem={({ item }) => {
                const isSelected = item.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      onChange(item.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => ({
                      paddingVertical: spacing.md,
                      paddingHorizontal: spacing.md,
                      borderRadius: radius.md,
                      backgroundColor: isSelected
                        ? colors.primaryMuted
                        : pressed
                          ? colors.surfaceMuted
                          : 'transparent',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                    })}
                  >
                    <View style={{ flex: 1 }}>
                      <AppText variant="body" weight={isSelected ? 'semibold' : 'regular'}>
                        {item.label}
                      </AppText>
                      {item.description ? (
                        <AppText variant="caption" tone="muted">
                          {item.description}
                        </AppText>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <Icon name="check" size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.45)',
    justifyContent: 'flex-end',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginTop: 10,
    marginBottom: 10,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
