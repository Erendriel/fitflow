import type { TextStyle } from 'react-native';

// FitFlow is dark-only (app.json userInterfaceStyle: "dark"), so colors are static values.
export const colors = {
  bg: '#101210',
  surface: '#1B1F1B',
  surfaceRaised: '#252A25',
  border: '#2F352F',
  primary: '#C5F36B',
  onPrimary: '#101210', // 14.7:1 on primary
  secondary: '#8DAB54',
  text: '#F5F7F2',
  textMuted: '#92988E', // 6.4:1 on bg, 5.7:1 on surface (AA)
  error: '#FF6868',
  success: '#8DDC91',
  scrim: 'rgba(0, 0, 0, 0.6)',
} as const;

export type ColorToken = keyof typeof colors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16, // screen edge padding
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 10, // controls
  md: 16, // cards
  lg: 28, // sheets
  full: 9999,
} as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
} as const;

// Display face for titles and numbers; system font for body text (best legibility + Dynamic Type).
export const type = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: colors.text },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.text },
  heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.text },
  subheading: { fontSize: 17, lineHeight: 24, fontWeight: '600', color: colors.text },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400', color: colors.text },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.text },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400', color: colors.textMuted },
  countdown: {
    fontFamily: fonts.displayMedium,
    fontSize: 68,
    lineHeight: 76,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  counter: {
    fontFamily: fonts.displayMedium,
    fontSize: 51,
    lineHeight: 60,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  stat: {
    fontFamily: fonts.displayMedium,
    fontSize: 28,
    lineHeight: 32,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

export const motion = {
  fast: 150, // press, toggle
  base: 250, // enter/exit
  slow: 400, // sheets, screens
} as const;

export const hitSlop = 8; // extra touch area so small icons still reach 44pt
export const minTouch = 44;
