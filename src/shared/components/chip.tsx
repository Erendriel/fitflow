import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';

import { colors, minTouch, radius, spacing } from '@/shared/theme';

import { Icon, type IconName } from './icon';
import { Text } from './text';
import { usePressScale } from './use-press-scale';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  /** 'tab' inside a tablist (segmented control), 'radio'/'checkbox' inside choice groups. */
  accessibilityRole?: 'button' | 'tab' | 'radio' | 'checkbox';
};

export function Chip({ label, selected = false, onPress, icon, accessibilityRole = 'button' }: ChipProps) {
  const { animatedStyle, onPressIn, onPressOut } = usePressScale();
  const fg = selected ? 'onPrimary' : 'text';
  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[styles.base, selected ? styles.selected : styles.idle, animatedStyle]}>
      {icon && <Icon name={icon} size={16} color={fg} />}
      <Text variant="label" color={fg}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + spacing.xs / 2, // optical nudge: 6pt between small icon and label
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  idle: { backgroundColor: colors.surface, borderColor: colors.border },
});
