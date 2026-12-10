import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { CoachId } from '@/features/retention';
import { Icon } from '@/shared/components';
import { colors, hitSlop, minTouch, radius } from '@/shared/theme';

import { demoArtFor } from '../art/registry';
import { COACHES } from '../coaches';
import type { BandId, OutfitId } from '../outfits';
import { demoFor } from '../poses';
import type { Physique } from '../services/physique';
import { CoachFigure } from './coach-figure';

export type ExerciseDemoProps = {
  slug: string;
  coach: CoachId;
  size: number;
  physique?: Physique;
  outfit?: OutfitId;
  band?: BandId | null;
};

/** Looping coach demonstration of an exercise, or nothing when the exercise has no demo yet. */
export function ExerciseDemo({ slug, coach, size, physique, outfit, band }: ExerciseDemoProps) {
  const reduced = useReducedMotion();
  // Reduced motion starts on the key pose; the user can still choose to play it.
  const [playing, setPlaying] = useState(!reduced);
  const demo = demoFor(slug);
  if (!demo) return null;
  const name = slug.replace(/-/g, ' ');
  const label = `${COACHES[coach].name} demonstrating ${name}`;
  const frames = demoArtFor(coach, slug);
  const still = frames?.length === 1;
  return (
    <View style={styles.wrap}>
      {frames ? (
        <IllustratedDemo
          key={`${coach}-${slug}`}
          frames={frames}
          size={size}
          playing={playing}
          label={label}
        />
      ) : (
        <CoachFigure
          key={slug}
          coach={coach}
          demo={demo}
          size={size}
          physique={physique}
          outfit={outfit}
          band={band}
          playing={playing}
          accessibilityLabel={label}
        />
      )}
      {still ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? `Pause ${name} demo` : `Play ${name} demo`}
          hitSlop={hitSlop}
          onPress={() => setPlaying((p) => !p)}
          style={({ pressed }) => [styles.control, pressed && styles.pressed]}>
          <Icon
            name={
              playing ? { ios: 'pause.fill', android: 'pause' } : { ios: 'play.fill', android: 'play_arrow' }
            }
            size={18}
          />
        </Pressable>
      )}
    </View>
  );
}

const HOLD_MS = 700;
const FADE_MS = 450;

/**
 * Illustrated demo: holds the start frame, crossfades to the end frame and back. A single frame (a hold such
 * as the plank) is a still picture. Paused, it stays on the frame it reached.
 * shortcut: only the first two frames animate; add a frame index loop if a demo ever needs three poses.
 */
function IllustratedDemo({
  frames,
  size,
  playing,
  label,
}: {
  frames: readonly number[];
  size: number;
  playing: boolean;
  label: string;
}) {
  const end = useSharedValue(0);
  const animate = playing && frames.length > 1;
  useEffect(() => {
    if (!animate) {
      cancelAnimation(end);
      return;
    }
    const fade = (to: number) =>
      withDelay(HOLD_MS, withTiming(to, { duration: FADE_MS, easing: Easing.inOut(Easing.quad) }));
    end.set(withRepeat(withSequence(fade(1), fade(0)), -1, false));
    return () => cancelAnimation(end);
  }, [animate, end]);
  // Transparent art: the start frame must fade out too, or both poses show at once.
  const startStyle = useAnimatedStyle(() => ({ opacity: frames.length > 1 ? 1 - end.get() : 1 }));
  const endStyle = useAnimatedStyle(() => ({ opacity: end.get() }));
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}>
      <Animated.View style={[StyleSheet.absoluteFill, startStyle]}>
        <Image source={frames[0]} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
      </Animated.View>
      {frames[1] === undefined ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, endStyle]}>
          <Image source={frames[1]} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Fills the card so the control sits in the card's corner, clear of the coach (faces can be low and right).
  wrap: { alignSelf: 'stretch', flex: 1, alignItems: 'center', justifyContent: 'center' },
  control: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: minTouch,
    height: minTouch,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  pressed: { opacity: 0.7 },
});
