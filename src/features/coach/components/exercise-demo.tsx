import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { CoachId } from '@/features/retention';
import { Icon } from '@/shared/components';
import { colors, hitSlop, minTouch, radius, spacing } from '@/shared/theme';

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
  return (
    <View style={styles.wrap}>
      <CoachFigure
        key={slug}
        coach={coach}
        demo={demo}
        size={size}
        physique={physique}
        outfit={outfit}
        band={band}
        playing={playing}
        accessibilityLabel={`${COACHES[coach].name} demonstrating ${name}`}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? `Pause ${name} demo` : `Play ${name} demo`}
        hitSlop={hitSlop}
        onPress={() => setPlaying((p) => !p)}
        style={({ pressed }) => [styles.control, pressed && styles.pressed]}>
        <Icon name={playing ? { ios: 'pause.fill', android: 'pause' } : { ios: 'play.fill', android: 'play_arrow' }} size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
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
    margin: spacing.xs,
  },
  pressed: { opacity: 0.7 },
});
