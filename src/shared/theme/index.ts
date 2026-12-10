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

// Coach characters (src/features/coach). Flat fills, no outlines: shapes of one color merge into a silhouette.
export const coachColors = {
  ink: '#161A16', // face features
  shine: '#FFFFFF', // eye highlights
  blush: '#FF8F7A',
  tongue: '#FF6F6F',
  teeth: '#F5F7F2',
  bone: '#EEE7D2',
  boneShade: '#BDB49B',
  shoe: '#EEF1EA',
  sweat: '#7CC8FF',
  steam: '#E3E7DF',
  zzz: '#AEB9C9',
  sparkle: colors.primary,
  cobweb: '#C9CCC4',
  flash: '#FFFFFF',
  iron: '#7D857E', // dumbbells
  // 'gone' mood: the coach's gravestone
  stone: '#8E968E',
  stoneShade: '#747C74',
  stoneBase: '#5E655E',
  carve: '#545B54',
  grass: '#6E9A3A',
  grassLight: '#8DBA52',
  ghost: '#E6F0EB',
  // Sweatband cosmetics (shop codes). null/absent = the coach's default band.
  bands: {
    'band-coral': '#FF7468',
    'band-sky': '#5CC8FF',
    'band-violet': '#B08CFF',
    'band-gold': '#FFC84A',
  },
  // Outfit cosmetics. Shade = far-side limbs in profile.
  outfits: {
    trackSuit: { top: '#E2574C', topShade: '#B8443A', bottom: '#E2574C', bottomShade: '#B8443A', stripe: '#F5F7F2' },
    basketball: { top: '#3F7BFF', topShade: '#2F5FD0', bottom: '#3F7BFF', bottomShade: '#2F5FD0', accent: '#F5F7F2', socks: '#F5F7F2' },
    runner: { top: '#FF5E8A', topShade: '#D44670', bottom: '#5C6A8F', bottomShade: '#46526F', accent: '#F5F7F2' },
    boxer: { top: '#F4C34A', topShade: '#CC9E33', bottom: '#D94040', bottomShade: '#B03232', gloves: '#E53935', wraps: '#F5F7F2' },
    yoga: { top: '#B5D4C1', topShade: '#93B39F', bottom: '#9A90C8', bottomShade: '#7C73A8' },
    superhero: { top: '#3D6BFF', topShade: '#2D52C8', bottom: '#2D52C8', bottomShade: '#233F9C', accent: '#FFD23F', cape: '#E5383B' },
  },
  bro: {
    skin: '#B97A56',
    skinShade: '#9A6344',
    hair: '#2A1D17',
    band: '#FF7A45',
    top: colors.primary,
    topShade: '#9DC352',
    bottom: '#4A5872',
    bottomShade: '#38435A',
  },
  sis: {
    skin: '#F0C29A',
    skinShade: '#D4A27A',
    hair: '#9A4426',
    band: colors.primary,
    top: '#A587FF',
    topShade: '#8467E0',
    bottom: '#4E5778',
    bottomShade: '#3B4360',
  },
} as const;
