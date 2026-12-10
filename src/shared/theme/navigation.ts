import { DarkTheme, type Theme } from 'expo-router';

import { colors, fonts } from './index';

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
    notification: colors.primary,
  },
};

// Shared header look for every Stack in the app.
export const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: fonts.display, color: colors.text },
  headerLargeTitleStyle: { fontFamily: fonts.display, color: colors.text },
  headerShadowVisible: false,
  // Chevron only: the previous screen can be a route group ("(tabs)"), never a user-facing title.
  headerBackButtonDisplayMode: 'minimal',
  contentStyle: { backgroundColor: colors.bg },
} as const;
