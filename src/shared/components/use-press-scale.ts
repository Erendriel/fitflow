import { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '@/shared/theme';

// Shared pressed feedback: scale down slightly while held. withTiming honours the system reduced-motion setting.
export function usePressScale(pressedScale = 0.97) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    animatedStyle,
    onPressIn: () => {
      scale.set(withTiming(pressedScale, { duration: motion.fast }));
    },
    onPressOut: () => {
      scale.set(withTiming(1, { duration: motion.fast }));
    },
  };
}
