import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { Exercise } from '@/features/exercises';
import { Icon, Text } from '@/shared/components';
import { colors, minTouch, motion, spacing } from '@/shared/theme';

/** Collapsed by default so the set stays the focus; one tap shows how to do it. */
export function ExerciseInstructions({ exercise }: { exercise: Pick<Exercise, 'instructions' | 'tips'> }) {
  const [open, setOpen] = useState(false);
  if (!exercise.instructions.length && !exercise.tips.length) return null;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
        <Text variant="label" color="primary">
          How to do it
        </Text>
        <Icon
          name={
            open
              ? { ios: 'chevron.up', android: 'expand_less' }
              : { ios: 'chevron.down', android: 'expand_more' }
          }
          size={16}
          color="primary"
        />
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(motion.base)} style={styles.body}>
          {exercise.instructions.map((line, i) => (
            <View key={i} style={styles.item}>
              <Text variant="label" color="textMuted" style={styles.index}>
                {i + 1}
              </Text>
              <Text style={styles.flex}>{line}</Text>
            </View>
          ))}
          {exercise.tips.map((tip, i) => (
            <View key={`tip${i}`} style={styles.item}>
              <Icon name={{ ios: 'lightbulb', android: 'lightbulb' }} size={16} color="secondary" />
              <Text color="textMuted" style={styles.flex}>
                {tip}
              </Text>
            </View>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pressed: { opacity: 0.6 },
  body: {
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  item: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  index: { width: spacing.lg, textAlign: 'center' },
  flex: { flex: 1 },
});
