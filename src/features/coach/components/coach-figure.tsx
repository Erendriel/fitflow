import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type DerivedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { CoachId } from '@/features/retention';
import { coachColors, motion, radius } from '@/shared/theme';

import { coachLabel, type CoachMood, type LiveMood } from '../coaches';
import type { BandId, OutfitId } from '../outfits';
import { FRONT_STAND, type ExerciseDemo } from '../poses';
import { figureViewBox } from '../rig/frame';
import { buildCoachShapes, lerpParams, PHYSIQUE_PARAMS, type CoachShapes, type Shape } from '../rig/shapes';
import { ground, lerpPose, STAND, type Pose, type View as RigView } from '../rig/skeleton';
import type { Physique } from '../services/physique';
import { CoachGrave, useGraveExit } from './coach-grave';
import { usePop } from './use-pop';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

export type CoachFigureProps = {
  coach: CoachId;
  /** Loop to play. Without it the coach holds `pose` (default: standing). */
  demo?: ExerciseDemo;
  pose?: Pose;
  view?: RigView;
  /** 'gone' shows the gravestone instead of the body (physique and outfit then only decorate the grave). */
  mood?: CoachMood;
  physique?: Physique;
  outfit?: OutfitId;
  band?: BandId | null;
  /** Largest side in points. */
  size: number;
  /** Defaults to true, or false when the system asks for reduced motion (the key pose is shown instead). */
  playing?: boolean;
  accessibilityLabel?: string;
};

/** Full-body coach, or its gravestone when `mood` is 'gone'. Leaving 'gone' shakes the stone, then pops the coach out. */
export function CoachFigure(props: CoachFigureProps) {
  const { coach, mood = 'happy', band, outfit, size, accessibilityLabel } = props;
  const { showGrave, shakeStyle } = useGraveExit(mood === 'gone');
  const { popStyle, flashStyle } = usePop(showGrave ? 'grave' : 'alive');
  return (
    <Animated.View style={popStyle}>
      {showGrave ? (
        <Animated.View style={shakeStyle} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel ?? coachLabel(coach, 'gone')}>
          <CoachGrave coach={coach} band={band} outfit={outfit} size={size} />
        </Animated.View>
      ) : (
        <RiggedFigure {...props} mood={mood === 'gone' ? 'angry' : mood} />
      )}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.flash, flashStyle]} />
      </View>
    </Animated.View>
  );
}

/**
 * Full-body coach. Every frame runs on the UI thread: a frame callback advances the clock, a derived value
 * interpolates the pose and rebuilds the path strings, and each <Path> reads its `d` through animatedProps.
 */
function RiggedFigure({
  coach,
  demo,
  pose,
  view,
  mood = 'happy',
  physique = 'fit',
  outfit = 'starter',
  band = null,
  size,
  playing,
  accessibilityLabel,
}: CoachFigureProps & { mood?: LiveMood }) {
  const reduced = useReducedMotion();
  const d = useMemo<ExerciseDemo>(
    () => demo ?? { keyframes: [pose ?? (view === 'side' ? ground(STAND, 'side') : FRONT_STAND)], durationsMs: [1], view: view ?? 'front', key: 0 },
    [demo, pose, view],
  );
  const keyframes = d.keyframes;
  const durations = d.durationsMs;
  const total = durations.reduce((s, ms) => s + ms, 0);
  const keyTime = durations.slice(0, d.key).reduce((s, ms) => s + ms, 0);
  const skeleton = physique === 'skeleton';
  const prop = d.prop;
  const rigView = d.view;

  // Clock
  const elapsed = useSharedValue(keyTime);
  const loop = useSharedValue(total);
  const clock = useFrameCallback((frame) => {
    elapsed.set((elapsed.get() + (frame.timeSincePreviousFrame ?? 0)) % loop.get());
  }, false);
  const run = (playing ?? !reduced) && keyframes.length > 1;
  useEffect(() => {
    loop.set(total);
    elapsed.set(keyTime);
  }, [d, total, keyTime, loop, elapsed]);
  useEffect(() => {
    clock.setActive(run);
  }, [run, clock]);

  // Physique morph between flesh shapes; a swap with a pop when a skeleton is involved.
  const target = PHYSIQUE_PARAMS[physique];
  const fromP = useSharedValue(target);
  const toP = useSharedValue(target);
  const morph = useSharedValue(1);
  const previous = useRef(physique);
  useEffect(() => {
    const was = previous.current;
    if (was === physique) return;
    previous.current = physique;
    if (reduced || was === 'skeleton' || physique === 'skeleton') {
      fromP.set(target);
      toP.set(target);
      morph.set(1);
      return;
    }
    fromP.set(lerpParams(fromP.get(), toP.get(), morph.get()));
    toP.set(target);
    morph.set(0);
    morph.set(withTiming(1, { duration: motion.slow, easing: EASE_IN_OUT }));
  }, [physique, reduced, target, fromP, toP, morph]);
  const { popStyle, flashStyle } = usePop(skeleton ? 'bones' : 'flesh');

  const shapes = useDerivedValue(() => {
    const e = elapsed.get();
    let i = 0;
    let start = 0;
    while (i < durations.length - 1 && e >= start + durations[i]) {
      start += durations[i];
      i++;
    }
    const local = Math.min(1, (e - start) / durations[i]);
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * local); // ease-in-out between keyframes
    const p = lerpPose(keyframes[i], keyframes[(i + 1) % keyframes.length], eased);
    const physiqueNow = lerpParams(fromP.get(), toP.get(), morph.get());
    return buildCoachShapes({ coach, pose: p, mood, view: rigView, physique: physiqueNow, skeleton, prop, outfit, band });
  });

  // Static template: fixes the slot count and colours (constant for these inputs).
  const template = useMemo(
    () => buildCoachShapes({ coach, pose: keyframes[d.key], mood, view: rigView, physique: target, skeleton, prop, outfit, band }),
    [coach, keyframes, d.key, mood, rigView, target, skeleton, prop, outfit, band],
  );
  const vb = useMemo(() => figureViewBox(keyframes, rigView), [keyframes, rigView]);
  const scale = size / Math.max(vb[2], vb[3]);

  return (
    <Animated.View
      style={[{ width: vb[2] * scale, height: vb[3] * scale }, popStyle]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? coachLabel(coach, mood)}>
      <Svg width="100%" height="100%" viewBox={vb.join(' ')}>
        {template.body.map((s, i) => (
          <Slot key={`b${i}`} shapes={shapes} part="body" index={i} shape={s} />
        ))}
        {template.extras.map((s, i) => (
          <Slot key={`e${i}`} shapes={shapes} part="extras" index={i} shape={s} />
        ))}
      </Svg>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.flash, flashStyle]} />
      </View>
    </Animated.View>
  );
}

type SlotProps = { shapes: DerivedValue<CoachShapes>; part: keyof CoachShapes; index: number; shape: Shape };

function Slot({ shapes, part, index, shape }: SlotProps) {
  const animatedProps = useAnimatedProps(() => ({ d: shapes.get()[part][index]?.d ?? 'M0 0' }));
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      d={shape.d}
      fill={shape.fill}
      stroke={shape.stroke}
      strokeWidth={shape.width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

const styles = StyleSheet.create({
  flash: { flex: 1, borderRadius: radius.full, backgroundColor: coachColors.flash, opacity: 0 },
});
