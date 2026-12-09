import React from 'react';
import { Image, View } from 'react-native';
import { initialsFromName } from '@skillswap/shared';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

interface AvatarProps {
  name?: string | null;
  uri?: string | null;
  size?: number;
  ring?: boolean;
}

export function Avatar({ name, uri, size = 48, ring = false }: AvatarProps) {
  const { colors } = useTheme();
  const initials = initialsFromName(name);

  return (
    <View
      accessibilityLabel={name ? `${name}'s avatar` : 'Avatar'}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: colors.primaryMuted,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        borderWidth: 2,
        borderColor: ring ? colors.primary : colors.primarySoft,
      }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <AppText
          variant={size >= 64 ? 'h2' : size >= 40 ? 'bodyLarge' : 'small'}
          tone="primary"
          weight="bold"
        >
          {initials}
        </AppText>
      )}
    </View>
  );
}
