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
  outline: '#3A2219', // warm dark brown line art (never pure black)
  ink: '#2A1812', // eyes and small face strokes
  mouth: '#7A2E2A',
  shine: '#FFFFFF', // eye highlights
  blush: '#F4927E',
  tongue: '#F07D7D',
  teeth: '#F5F7F2',
  bone: '#EEE7D2',
  boneShade: '#C9BFA4',
  sweat: '#7CC8FF',
  steam: '#E3E7DF',
  zzz: '#AEB9C9',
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
  // Per coach. accent: lime is Gymbro's (and the brand's), purple is Gymsis's. band = default wristbands.
  // Starter kit is near-black like the reference sheet, lifted to charcoal so it still separates from the dark UI.
  bro: {
    skin: '#EFB283',
    skinShade: '#D48F62',
    hair: '#4A2C20',
    hairShade: '#2F1A12',
    accent: colors.primary,
    band: '#2B272E',
    top: '#3A3640',
    topShade: '#2A2630',
    bottom: '#3A3640',
    bottomShade: '#2A2630',
    shoe: '#2E2A31',
    sole: '#F1EEE8',
  },
  sis: {
    skin: '#F6C7A2',
    skinShade: '#E3A47F',
    hair: '#46261F',
    hairShade: '#2C1612',
    accent: '#A77BF0',
    scrunchie: colors.primary,
    band: '#2B272E',
    top: '#3D2F4A',
    topShade: '#2C2236',
    bottom: '#322E3A',
    bottomShade: '#24212B',
    shoe: '#2E2A31',
    sole: '#F1EEE8',
  },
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
} as const;
