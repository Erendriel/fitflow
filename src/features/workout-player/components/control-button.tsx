import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon, Text, usePressScale, type IconName } from '@/shared/components';
import { colors, minTouch, radius, spacing } from '@/shared/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SIZE = minTouch + spacing.xl; // 68pt: comfortably above the 56pt target for primary controls

export type ControlButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  prominent?: boolean;
};

/** Round transport control with a caption (Previous / Pause / Skip). */
export function ControlButton({
  icon,
  label,
  onPress,
  disabled = false,
  prominent = false,
}: ControlButtonProps) {
  const { animatedStyle, onPressIn, onPressOut } = usePressScale(0.92);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[styles.wrap, disabled && styles.disabled, animatedStyle]}>
      <View style={[styles.circle, prominent && styles.prominent]}>
        <Icon name={icon} size={prominent ? 28 : 22} color={prominent ? 'onPrimary' : 'text'} />
      </View>
      <Text variant="caption" numberOfLines={1}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.xs, flex: 1 },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  prominent: { backgroundColor: colors.text, borderColor: colors.text },
  disabled: { opacity: 0.35 },
});
