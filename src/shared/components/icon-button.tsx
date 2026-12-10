import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { colors, hitSlop, minTouch, radius } from '@/shared/theme';

import { Icon, type IconName } from './icon';
import { usePressScale } from './use-press-scale';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type IconButtonProps = {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  variant?: 'surface' | 'ghost';
};

export function IconButton({ icon, accessibilityLabel, onPress, variant = 'surface' }: IconButtonProps) {
  const { animatedStyle, onPressIn, onPressOut } = usePressScale(0.92);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={hitSlop}
      style={[styles.base, variant === 'surface' && styles.surface, animatedStyle]}>
      <Icon name={icon} size={20} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: minTouch,
    minHeight: minTouch,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surface: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
});
