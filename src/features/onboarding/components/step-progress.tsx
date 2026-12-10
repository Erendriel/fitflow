import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, motion, radius, spacing } from '@/shared/theme';

type Props = { current: number; total: number };

/** Thin bar showing how far through onboarding the user is. withTiming honours reduced motion. */
export function StepProgress({ current, total }: Props) {
  const progress = useSharedValue((current + 1) / total);
  useEffect(() => {
    progress.set(withTiming((current + 1) / total, { duration: motion.base }));
  }, [current, total, progress]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current + 1} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: current + 1 }}
      style={styles.track}>
      <Animated.View style={[styles.fill, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flex: 1, height: spacing.xs, borderRadius: radius.full, backgroundColor: colors.surfaceRaised, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
});
