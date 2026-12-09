import { useWindowDimensions } from 'react-native';
import { layout, spacing } from './tokens';

/**
 * Responsive helpers — one place that decides how the app adapts to
 * small phones, large phones and tablets. Uses only React Native's
 * built-in useWindowDimensions, so it reacts to rotation too.
 *
 * Breakpoints (dp):
 *   < 360  small phone  — compact avatars, padding and type
 *   360–699 phone       — default single-column layout
 *   >= 700 tablet       — centred max-width column, 2-column grids
 */
export interface Responsive {
  width: number;
  height: number;
  isSmallPhone: boolean;
  isPhone: boolean;
  isTablet: boolean;
  /** Number of columns for match / member card grids. */
  columns: number;
  /** Horizontal screen padding (grows on tablets to centre content). */
  horizontalPadding: number;
  /** Avatar size for list rows (match / search / request cards). */
  listAvatar: number;
  /** Avatar size for profile headers. */
  profileAvatar: number;
  /** Scale a base size up slightly on tablets, down on small phones. */
  scale: (base: number) => number;
}

export function getResponsive(width: number, height: number): Responsive {
  const isTablet = width >= layout.tabletBreakpoint;
  const isSmallPhone = width < layout.smallPhoneBreakpoint;
  const side =
    isTablet
      ? Math.max(spacing.lg, (width - layout.contentMaxWidth) / 2 + spacing.lg)
      : isSmallPhone
        ? spacing.md
        : spacing.lg;
  const scale = (base: number) => {
    if (isTablet) return Math.round(base * 1.06);
    if (isSmallPhone) return Math.round(base * 0.94);
    return base;
  };
  return {
    width,
    height,
    isSmallPhone,
    isPhone: !isTablet,
    isTablet,
    columns: isTablet ? 2 : 1,
    horizontalPadding: side,
    listAvatar: isSmallPhone ? 44 : isTablet ? 56 : 52,
    profileAvatar: isSmallPhone ? 64 : isTablet ? 84 : 72,
    scale,
  };
}

export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  return getResponsive(width, height);
}

/** Style for one item inside a wrapping responsive grid (1 col phone, 2 col tablet). */
export function gridItemStyle(columns: number) {
  if (columns <= 1) return { flex: 1 as const, flexBasis: '100%' as const };
  return {
    flexGrow: 1 as const,
    flexShrink: 1 as const,
    flexBasis: 0 as const,
    minWidth: 260 as const,
  };
}

export { layout };
