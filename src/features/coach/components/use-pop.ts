import { useEffect, useRef } from 'react';
import { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { motion } from '@/shared/theme';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** Quick flash + pop whenever `trigger` changes (the physique transformation). Instant swap when motion is reduced. */
export function usePop(trigger: string) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const flash = useSharedValue(0);
  const first = useRef(trigger);
  useEffect(() => {
    if (first.current === trigger) return;
    first.current = trigger;
    if (reduced) return;
    flash.set(withSequence(withTiming(0.85, { duration: motion.fast / 2 }), withTiming(0, { duration: motion.slow, easing: EASE_OUT })));
    scale.set(withSequence(withTiming(1.08, { duration: motion.fast / 2 }), withSpring(1, { duration: motion.slow, dampingRatio: 0.5 })));
  }, [trigger, reduced, flash, scale]);
  return {
    popStyle: useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] })),
    flashStyle: useAnimatedStyle(() => ({ opacity: flash.get() })),
  };
}
