import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing, type ColorToken } from '@/shared/theme';

import { Text } from './text';

export type BadgeProps = {
  label: string;
  tone?: 'neutral' | 'primary' | 'success' | 'error';
};

const tones: Record<NonNullable<BadgeProps['tone']>, { bg: ColorToken; fg: ColorToken }> = {
  neutral: { bg: 'surfaceRaised', fg: 'textMuted' },
  primary: { bg: 'primary', fg: 'onPrimary' },
  success: { bg: 'surfaceRaised', fg: 'success' },
  error: { bg: 'surfaceRaised', fg: 'error' },
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const t = tones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: colors[t.bg] }]}>
      <Text variant="caption" color={t.fg} style={styles.text}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + spacing.xs / 2, // optical nudge: pill text needs 10pt sides
    paddingVertical: spacing.xs / 2,
    borderRadius: radius.full,
  },
  text: { fontWeight: '600' },
});
