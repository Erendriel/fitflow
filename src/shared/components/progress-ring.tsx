import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { colors, motion, type ColorToken } from '@/shared/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type ProgressRingProps = {
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: ColorToken;
  trackColor?: ColorToken;
  children?: ReactNode;
  accessibilityLabel?: string;
};

export const clampProgress = (p: number) => (Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0);

export function ProgressRing({
  progress,
  size = 120,
  strokeWidth = 10,
  color = 'primary',
  trackColor = 'surfaceRaised',
  children,
  accessibilityLabel,
}: ProgressRingProps) {
  const value = clampProgress(progress);
  const reducedMotion = useReducedMotion();
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const animated = useSharedValue(reducedMotion ? value : 0);

  useEffect(() => {
    animated.set(reducedMotion ? value : withTiming(value, { duration: motion.slow }));
  }, [value, reducedMotion, animated]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animated.get()),
  }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{ width: size, height: size }}>
      {/* Rotate so progress starts at 12 o'clock. */}
      <Svg width={size} height={size} style={styles.rotate}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors[trackColor]} strokeWidth={strokeWidth} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors[color]}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          fill="none"
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  rotate: { transform: [{ rotate: '-90deg' }] },
  center: { alignItems: 'center', justifyContent: 'center' },
});
