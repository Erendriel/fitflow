import { Pressable, StyleSheet, View } from 'react-native';

import { hitSlop, minTouch, spacing } from '@/shared/theme';

import { Text } from './text';

export type SectionHeaderProps = {
  title: string;
  action?: { label: string; onPress: () => void };
};

export function SectionHeader({ title, action }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text variant="subheading" accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          hitSlop={hitSlop}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
          <Text variant="label" color="primary">
            {action.label}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { flexShrink: 1 },
  action: { minHeight: minTouch, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
