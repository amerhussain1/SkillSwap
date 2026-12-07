import React from 'react';
import {
  RefreshControl,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  bottomInset?: boolean;
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  refreshing,
  onRefresh,
  contentContainerStyle,
  style,
  bottomInset = false,
}: ScreenProps) {
  const { colors, spacing } = useTheme();
  const edges: Array<'top' | 'bottom' | 'left' | 'right'> = bottomInset
    ? ['top', 'bottom', 'left', 'right']
    : ['top', 'left', 'right'];

  const padding = padded ? { padding: spacing.lg } : undefined;

  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.background }, style]} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padding, { flexGrow: 1, gap: spacing.lg }, contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={Boolean(refreshing)}
                onRefresh={onRefresh}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, padding, contentContainerStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}
