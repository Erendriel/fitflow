import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { colors, minTouch, radius, spacing, type ColorToken } from '@/shared/theme';

import { Icon, type IconName } from './icon';
import { Text } from './text';
import { usePressScale } from './use-press-scale';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  size?: 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

const variants: Record<NonNullable<ButtonProps['variant']>, { bg: ColorToken | null; fg: ColorToken; border?: ColorToken }> = {
  primary: { bg: 'primary', fg: 'onPrimary' },
  secondary: { bg: 'surfaceRaised', fg: 'text', border: 'border' },
  ghost: { bg: null, fg: 'primary' },
  destructive: { bg: 'surface', fg: 'error', border: 'border' },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
  accessibilityHint,
}: ButtonProps) {
  const { animatedStyle, onPressIn, onPressOut } = usePressScale();
  const inactive = disabled || loading;
  const v = variants[variant];

  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={handlePress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[
        styles.base,
        size === 'lg' && styles.lg,
        v.bg && { backgroundColor: colors[v.bg] },
        v.border && { borderColor: colors[v.border], borderWidth: StyleSheet.hairlineWidth },
        disabled && styles.disabled,
        animatedStyle,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors[v.fg]} />
      ) : (
        <View style={styles.content}>
          {icon && <Icon name={icon} size={18} color={v.fg} />}
          <Text variant="label" color={v.fg} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouch,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lg: { minHeight: minTouch + spacing.md, borderRadius: radius.md },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  disabled: { opacity: 0.4 },
});
