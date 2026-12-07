import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon } from './Icon';

interface RatingStarsProps {
  rating: number;
  count?: number;
  size?: number;
  interactive?: boolean;
  onChange?: (rating: number) => void;
  showValue?: boolean;
}

export function RatingStars({
  rating,
  count,
  size = 16,
  interactive = false,
  onChange,
  showValue = true,
}: RatingStarsProps) {
  const { colors, spacing } = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = rating >= star;
          const content = (
            <Icon
              name="star"
              size={interactive ? size + 6 : size}
              color={filled ? colors.star : colors.borderStrong}
              filled={filled}
            />
          );
          if (!interactive) return <View key={star}>{content}</View>;
          return (
            <Pressable
              key={star}
              onPress={() => onChange?.(star)}
              accessibilityRole="button"
              accessibilityLabel={`Rate ${star} out of 5`}
              hitSlop={4}
            >
              {content}
            </Pressable>
          );
        })}
      </View>
      {showValue ? (
        <AppText variant="caption" tone="muted">
          {rating > 0 ? rating.toFixed(1) : 'No rating'}
          {typeof count === 'number' ? ` (${count})` : ''}
        </AppText>
      ) : null}
    </View>
  );
}
