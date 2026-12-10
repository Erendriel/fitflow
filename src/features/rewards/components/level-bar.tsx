import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { levelFromXp } from '@/features/retention';
import { Text } from '@/shared/components';
import { colors, motion, radius, spacing } from '@/shared/theme';

/** "Level n" with the XP bar towards the next level. withTiming honours reduced motion. */
export function LevelBar({ xp }: { xp: number }) {
  const { level, xpIntoLevel, xpForNext, progress } = levelFromXp(xp);
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withTiming(progress, { duration: motion.slow }));
  }, [progress, fill]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));

  return (
    <View style={styles.wrap}>
      <View style={styles.labels}>
        <Text variant="label">Level {level}</Text>
        <Text variant="caption">
          {xpIntoLevel} / {xpForNext} XP
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Level ${level}, ${xpForNext - xpIntoLevel} XP to level ${level + 1}`}
        accessibilityValue={{ min: 0, max: xpForNext, now: xpIntoLevel }}
        style={styles.track}>
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  labels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  track: { height: spacing.sm, borderRadius: radius.full, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
});
