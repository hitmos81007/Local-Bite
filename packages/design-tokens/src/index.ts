/**
 * LocalBite Canonical Design Tokens
 * Source: 04_UI_UX_Design_Brief.md
 */

export const colors = {
  // Brand Primary & Accents
  primary: '#E94B2B', // Warm chili orange-red
  primaryDark: '#B92D14', // Accessible solid button color
  accentGreen: '#13795B', // Fresh green for available / verified status
  destructiveRed: '#B42318', // Error / cancellation

  // Neutrals & Surfaces
  background: '#FFFCF7', // Warm off-white background
  surface: '#FFFFFF', // Clean card surface
  border: '#E8E5DF', // Subtle border
  borderLight: '#F3EFEA', // Hairline dividers

  // Typography
  textPrimary: '#1B2420', // Charcoal main text
  textSecondary: '#59635E', // Muted secondary text
  textDisabled: '#9EA8A3', // Disabled state text
  textInverse: '#FFFFFF', // High-contrast inverse text

  // Badges & Milestones
  badgeVeg: '#13795B',
  badgeNonVeg: '#B42318',
  badgeWarning: '#B54708',
  badgeInfo: '#026AA2',
} as const;

export const radii = {
  card: 12,
  modal: 16,
  pill: 999,
  input: 8,
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const touchTarget = {
  minWidth: 44,
  minHeight: 44,
} as const;

export const typography = {
  fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  fontSize: {
    display: 28,
    section: 20,
    body: 16,
    caption: 13,
  },
  lineHeight: {
    display: 32,
    section: 26,
    body: 24,
    caption: 18,
  },
  fontWeight: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
} as const;

export const motion = {
  fastMs: 150,
  defaultMs: 200,
  slowMs: 250,
} as const;
