// Design tokens for SkillSwap — single source of truth for the whole app.
// The teal/mint identity is kept; these values just make it consistent.
// Screens and components should use these (via useTheme) instead of
// hard-coded colours, sizes or magic numbers.

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const fontSize = {
  caption: 11,
  small: 13,
  body: 15,
  bodyLarge: 16,
  h3: 17,
  h2: 20,
  h1: 24,
  display: 30,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/** Layout constants shared by Screen, the tab bar and grids. */
export const layout = {
  /** Max content width on tablets / wide screens — content is centred. */
  contentMaxWidth: 640,
  /** Width (dp) at which the app switches to the tablet layout. */
  tabletBreakpoint: 700,
  /** Width (dp) below which phones get the compact treatment. */
  smallPhoneBreakpoint: 360,
  /** Height of the bottom tab bar, excluding the device safe-area inset. */
  tabBarHeight: 64,
  /** Extra clearance so the last item on a tab screen never hides
   *  behind the tab bar (tab bar height + breathing room). */
  tabBarClearance: 96,
} as const;

const light = {
  background: '#F4F7F8',
  backgroundElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#EAF0F2',
  text: '#0F172A',
  textSecondary: '#3F4C63',
  textMuted: '#64748B',
  textInverse: '#F8FAFC',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  primary: '#0F766E',
  primaryDeep: '#0B5E57',
  primaryPressed: '#115E59',
  primaryMuted: '#CCFBF1',
  primarySoft: '#E6F7F4',
  primaryText: '#FFFFFF',
  accent: '#B45309',
  accentMuted: '#FEF3C7',
  danger: '#B91C1C',
  dangerMuted: '#FEE2E2',
  success: '#047857',
  successMuted: '#D1FAE5',
  warning: '#B45309',
  star: '#F59E0B',
  overlay: 'rgba(15, 23, 42, 0.45)',
  skeleton: '#E2E8F0',
  inputBackground: '#FFFFFF',
  tabBar: '#FFFFFF',
  tabBarInactive: '#94A3B8',
  shadow: '#0F172A',
} as const;

const dark = {
  background: '#0A1120',
  backgroundElevated: '#0F1A2E',
  surface: '#111C31',
  surfaceMuted: '#182642',
  text: '#F1F5F9',
  textSecondary: '#C3D0E3',
  textMuted: '#8FA3BF',
  textInverse: '#0A1120',
  border: '#22314D',
  borderStrong: '#33466A',
  primary: '#2DD4BF',
  primaryDeep: '#5EEAD4',
  primaryPressed: '#5EEAD4',
  primaryMuted: '#0F3D3A',
  primarySoft: '#0C2B29',
  primaryText: '#04211F',
  accent: '#FBBF24',
  accentMuted: '#3D2E0A',
  danger: '#F87171',
  dangerMuted: '#3B1515',
  success: '#34D399',
  successMuted: '#0C2E24',
  warning: '#FBBF24',
  star: '#FBBF24',
  overlay: 'rgba(2, 6, 23, 0.65)',
  skeleton: '#1C2B47',
  inputBackground: '#0D1728',
  tabBar: '#0C1526',
  tabBarInactive: '#64748B',
  shadow: '#000000',
} as const;

export const palettes = { light, dark };
export type ThemeColors = Record<keyof typeof light, string>;
export type ColorSchemeName = keyof typeof palettes;

export const shadow = {
  card: {
    shadowColor: light.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  floating: {
    shadowColor: light.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  },
  button: {
    shadowColor: light.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  tabBar: {
    shadowColor: light.shadow,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;
