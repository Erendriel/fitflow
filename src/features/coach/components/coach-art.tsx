import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { CoachId } from '@/features/retention';
import { coachColors, radius } from '@/shared/theme';

import { artFor } from '../art/registry';
import { coachLabel, type CoachMood } from '../coaches';
import { OUTFITS, type BandId, type OutfitId } from '../outfits';
import type { Physique } from '../services/physique';
import { CoachAvatar } from './coach-avatar';
import { CoachFigure } from './coach-figure';
import { usePop } from './use-pop';

export type CoachArtProps = {
  coach: CoachId;
  mood: CoachMood;
  /** null while 'gone'. */
  physique?: Physique | null;
  /** Shop codes as stored on the profile; unknown codes fall back to the defaults. */
  outfit?: string | null;
  band?: string | null;
  variant: 'bust' | 'full';
  size: number;
};

const BOB_MS = 1800;
const SHAKE_MS = 600;

// Accepts outfit ids ('boxer') and the profile's shop codes ('outfit-boxer').
const asOutfit = (o?: string | null) => {
  const id = o?.replace(/^outfit-/, '');
  return id && id in OUTFITS ? (id as OutfitId) : undefined;
};
const asBand = (b?: string | null) => (b && b in coachColors.bands ? (b as BandId) : null);

/** The coach as a raster illustration when one is registered (see art/registry.ts), else the procedural rig. */
export function CoachArt(props: CoachArtProps) {
  const { coach, mood, physique, outfit, band, variant, size } = props;
  // Alternative versions rotate daily (local day number), never mid-screen.
  const now = new Date();
  const seed = now.getFullYear() * 400 + now.getMonth() * 31 + now.getDate();
  const source = artFor({ coach, mood, physique, outfit: asOutfit(outfit), variant, seed });
  if (source) return <RasterCoach source={source} {...props} />;
  const common = {
    coach,
    mood,
    physique: physique ?? undefined,
    outfit: asOutfit(outfit),
    band: asBand(band),
    size,
  };
  return variant === 'bust' ? <CoachAvatar {...common} /> : <CoachFigure {...common} />;
}

/** Idle bob, a jitter when angry or gone, and the pop + flash on a physique change. Static with reduced motion. */
function RasterCoach({ source, coach, mood, physique, size }: CoachArtProps & { source: number }) {
  const reduced = useReducedMotion();
  const shaky = mood === 'angry' || mood === 'gone';
  const phase = useSharedValue(0);
  useEffect(() => {
    phase.set(0);
    if (reduced) return;
    phase.set(
      withRepeat(withTiming(1, { duration: shaky ? SHAKE_MS : BOB_MS, easing: Easing.linear }), -1, false),
    );
    return () => cancelAnimation(phase);
  }, [reduced, shaky, phase]);
  const idleStyle = useAnimatedStyle(() => {
    const p = phase.get() * Math.PI * 2;
    return shaky
      ? { transform: [{ translateX: Math.sin(p * 3) * size * 0.012 }] }
      : { transform: [{ translateY: Math.sin(p) * size * 0.015 }] };
  });
  const { popStyle, flashStyle } = usePop(physique ?? 'grave');

  return (
    <Animated.View
      style={[{ width: size, height: size }, popStyle]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={coachLabel(coach, mood)}>
      <Animated.View style={[StyleSheet.absoluteFill, idleStyle]}>
        <Image source={source} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
      </Animated.View>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.flash, flashStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flash: { flex: 1, borderRadius: radius.full, backgroundColor: coachColors.flash, opacity: 0 },
});
