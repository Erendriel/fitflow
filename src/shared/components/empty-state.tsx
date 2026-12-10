import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/shared/theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Text } from './text';

export type EmptyStateProps = {
  icon?: IconName;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      {icon && (
        <View style={styles.iconWrap}>
          <Icon name={icon} size={28} color="primary" />
        </View>
      )}
      <View style={styles.copy}>
        <Text variant="heading" style={styles.center} accessibilityRole="header">
          {title}
        </Text>
        {message && (
          <Text color="textMuted" style={styles.center}>
            {message}
          </Text>
        )}
      </View>
      {action && <Button title={action.label} onPress={action.onPress} variant="secondary" />}
    </View>
  );
}

export const stateStyles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', gap: spacing.xl, padding: spacing.xxl },
  iconWrap: {
    width: spacing.xxxl + spacing.lg,
    height: spacing.xxxl + spacing.lg,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { gap: spacing.sm, alignItems: 'center', maxWidth: 320 }, // optical: keeps line length readable on tablets
  center: { textAlign: 'center' },
});

const styles = stateStyles;
