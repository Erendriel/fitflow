import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, spacing } from '@/shared/theme';

type Props = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** Shared frame for the auth flow: wordmark, heading, form, footer links. */
export function AuthScreen({ title, subtitle, children, footer }: Props) {
  return (
    <Screen keyboard edges={['top', 'bottom']} contentContainerStyle={styles.content}>
      <View style={styles.brand} accessibilityRole="header" accessibilityLabel="FitFlow">
        <View style={styles.mark} />
        <Text variant="heading">FitFlow</Text>
      </View>
      <View style={styles.heading}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text color="textMuted">{subtitle}</Text> : null}
      </View>
      <View style={styles.form}>{children}</View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Screen>
  );
}

const MARK = spacing.md; // brand dot, sized to sit on the wordmark's x-height

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingTop: spacing.xxxl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, backgroundColor: colors.primary },
  heading: { gap: spacing.sm, marginTop: spacing.xxl },
  form: { gap: spacing.lg, marginTop: spacing.xl },
  footer: { marginTop: 'auto', alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.sm },
});
