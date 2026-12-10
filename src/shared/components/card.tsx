import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type AccessibilityProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { colors, radius, spacing } from '@/shared/theme';

import { usePressScale } from './use-press-scale';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type CardProps = AccessibilityProps & {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Card({ children, onPress, style, ...a11y }: CardProps) {
  const { animatedStyle, onPressIn, onPressOut } = usePressScale(0.98);
  if (!onPress) {
    return (
      <View {...a11y} style={[styles.card, style]}>
        {children}
      </View>
    );
  }
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...a11y}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[styles.card, animatedStyle, style]}>
      {children}
    </AnimatedPressable>
  );
}

export const cardStyle = {
  backgroundColor: colors.surface,
  borderRadius: radius.md,
  borderCurve: 'continuous',
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: colors.border,
  padding: spacing.lg,
} as const satisfies ViewStyle;

const styles = StyleSheet.create({ card: cardStyle });
