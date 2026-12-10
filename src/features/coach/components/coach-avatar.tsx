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

import { coachLabel, type CoachMood, type LiveMood } from '../coaches';
import type { BandId, OutfitId } from '../outfits';
import type { Physique } from '../services/physique';
import { CoachFace } from './coach-face';
import { CoachGrave, useGraveExit } from './coach-grave';
import { usePop } from './use-pop';

export type CoachAvatarProps = {
  coach: CoachId;
  /** 'gone' shows the gravestone; leaving it shakes the stone and pops the coach back. */
  mood: CoachMood;
  physique?: Physique;
  outfit?: OutfitId;
  band?: BandId | null;
  size: number;
};

/** Loop length per mood: fast and bouncy when hyped, slow breathing when chill. */
const IDLE_MS: Record<LiveMood, number> = { hyped: 700, proud: 1800, happy: 1600, chill: 3200, bored: 4000, grumpy: 2400, angry: 900 };

/** Head-and-shoulders companion with a gentle per-mood idle loop (UI thread; static when motion is reduced). */
export function CoachAvatar(props: CoachAvatarProps) {
  const { coach, mood, band, outfit, size } = props;
  const { showGrave, shakeStyle } = useGraveExit(mood === 'gone');
  const { popStyle, flashStyle } = usePop(showGrave ? 'grave' : 'alive');
  return (
    <Animated.View style={popStyle}>
      {showGrave ? (
        <Animated.View style={shakeStyle} accessible accessibilityRole="image" accessibilityLabel={coachLabel(coach, 'gone')}>
          <CoachGrave coach={coach} band={band} outfit={outfit} size={size} />
        </Animated.View>
      ) : (
        <LiveAvatar {...props} mood={mood === 'gone' ? 'angry' : mood} />
      )}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.View style={[styles.flash, flashStyle]} />
      </View>
    </Animated.View>
  );
}

function LiveAvatar({ coach, mood, physique = 'fit', outfit = 'starter', band = null, size }: CoachAvatarProps & { mood: LiveMood }) {
  const reduced = useReducedMotion();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      cancelAnimation(phase);
      phase.set(0);
      return;
    }
    phase.set(0);
    phase.set(withRepeat(withTiming(1, { duration: IDLE_MS[mood], easing: Easing.linear }), -1, false));
    return () => cancelAnimation(phase);
  }, [mood, reduced, phase]);

  const bodyStyle = useAnimatedStyle(() => {
    const w = Math.sin(phase.get() * Math.PI * 2);
    switch (mood) {
      case 'hyped':
        return { transform: [{ translateY: -Math.abs(w) * size * 0.05 }] };
      case 'proud':
        return { transform: [{ rotate: `${w * 3}deg` }] };
      case 'chill':
        return { transform: [{ scale: 1 + w * 0.015 }] };
      case 'bored':
        return { transform: [{ translateY: (1 + w) * size * 0.008 }, { rotate: `${2 + w}deg` }] };
      case 'grumpy':
        return { transform: [{ rotate: `${w * 1.5}deg` }] };
      case 'angry':
        return { transform: [{ translateX: Math.sin(phase.get() * Math.PI * 6) * size * 0.012 }] };
      default:
        return { transform: [{ translateY: w * size * 0.012 }] };
    }
  });
  // Mood effects drift up and fade, then start over.
  const extrasStyle = useAnimatedStyle(() => ({
    opacity: 1 - phase.get() * 0.5,
    transform: [{ translateY: -phase.get() * size * 0.05 }],
  }));
  const { popStyle, flashStyle } = usePop(physique);

  const face = { coach, mood, physique, outfit, band, size };
  return (
    <Animated.View
      style={[{ width: size, height: size }, popStyle]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={coachLabel(coach, mood)}>
      <Animated.View style={bodyStyle}>
        <CoachFace {...face} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, extrasStyle]}>
        <CoachFace {...face} layer="extras" />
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
