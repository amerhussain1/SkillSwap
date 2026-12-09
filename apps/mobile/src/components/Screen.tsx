import React from 'react';
import {
  RefreshControl,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { useResponsive } from '../theme/responsive';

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

/**
 * App screen shell. Handles the three things every screen needs:
 * - responsive horizontal padding (centred max-width column on tablets),
 * - enough bottom padding that the last row/button is never hidden
 *   behind the bottom tab bar (tab screens) or the gesture bar,
 * - safe-area edges.
 */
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
  const { colors, spacing, layout } = useTheme();
  const { horizontalPadding } = useResponsive();
  const insets = useSafeAreaInsets();
  const edges: Array<'top' | 'bottom' | 'left' | 'right'> = bottomInset
    ? ['top', 'bottom', 'left', 'right']
    : ['top', 'left', 'right'];

  const padding = padded
    ? {
        paddingHorizontal: horizontalPadding,
        paddingTop: spacing.lg,
        // Tab bar clearance + device bottom inset: the bottom tab bar is
        // 64dp tall, so 96dp of clearance keeps every button reachable.
        paddingBottom: insets.bottom + layout.tabBarClearance,
      }
    : { paddingBottom: insets.bottom + layout.tabBarClearance };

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
