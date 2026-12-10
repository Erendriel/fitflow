import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { CoachId } from '@/features/retention';
import { motion } from '@/shared/theme';

import type { BandId, OutfitId } from '../outfits';
import { buildGraveShapes, GRAVE_VIEW_BOX } from '../rig/grave';
import type { Shape } from '../rig/shapes';

const VIEW_BOX = GRAVE_VIEW_BOX.join(' ');
const FLOAT_MS = 2600;
const SHAKE_MS = 70;

export type CoachGraveProps = { coach: CoachId; band?: BandId | null; outfit?: OutfitId; size: number };

/** The 'gone' coach. Ghost floats and spider bobs on the UI thread; static when motion is reduced. Decorative. */
export function CoachGrave({ coach, band = null, outfit = 'starter', size }: CoachGraveProps) {
  const shapes = useMemo(() => buildGraveShapes({ coach, band, outfit }), [coach, band, outfit]);
  const reduced = useReducedMotion();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    phase.set(withRepeat(withTiming(1, { duration: FLOAT_MS, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(phase);
  }, [reduced, phase]);
  const ghostStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.sin(phase.get() * Math.PI * 2) * size * 0.025 }] }));
  const spiderStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.sin(phase.get() * Math.PI * 4) * size * 0.015 }] }));

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[StyleSheet.absoluteFill, ghostStyle]}>
        <Layer shapes={shapes.ghost} size={size} />
      </Animated.View>
      <Layer shapes={shapes.body} size={size} />
      <Animated.View style={[StyleSheet.absoluteFill, spiderStyle]}>
        <Layer shapes={shapes.extras} size={size} />
      </Animated.View>
    </View>
  );
}

function Layer({ shapes, size }: { shapes: Shape[]; size: number }) {
  return (
    <Svg width={size} height={size} viewBox={VIEW_BOX} accessible={false}>
      {shapes.map((s, i) => (
        <Path
          key={i}
          d={s.d}
          fill={s.fill}
          stroke={s.stroke}
          strokeWidth={s.width}
          opacity={s.opacity}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

/**
 * Keeps the grave on screen while it shakes, then lets the live coach take over (the caller pops it in).
 * Reduced motion: instant swap.
 */
export function useGraveExit(gone: boolean) {
  const reduced = useReducedMotion();
  const [showGrave, setShowGrave] = useState(gone);
  if (gone && !showGrave) setShowGrave(true); // derived during render, not in an effect
  const exiting = !gone && showGrave;
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!exiting || reduced) return;
    shake.set(
      withSequence(
        ...[1, -1, 1, -1, 1].map((s) => withTiming(s * 4, { duration: SHAKE_MS })),
        withTiming(0, { duration: SHAKE_MS }),
      ),
    );
    const t = setTimeout(() => setShowGrave(false), SHAKE_MS * 6 + motion.fast);
    return () => clearTimeout(t);
  }, [exiting, reduced, shake]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.get()}deg` }] }));
  return { showGrave: gone || (exiting && !reduced), shakeStyle };
}
