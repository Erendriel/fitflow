import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/shared/theme';

import { currentStep, type PlayerState } from '../services/session-machine';

/** One segment per exercise, filled by the share of its sets done. */
export function WorkoutProgress({ player }: { player: PlayerState }) {
  const current = currentStep(player).exerciseIndex;
  const total = player.exercises.length;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Exercise ${current + 1} of ${total}`}
      accessibilityValue={{ min: 0, max: total, now: current + 1 }}
      style={styles.row}>
      {player.exercises.map((ex, i) => {
        const r = player.results[i];
        const fill = r.skipped ? 0 : Math.min(1, r.setsDone / ex.sets);
        return (
          <View key={i} style={[styles.segment, i === current && styles.current]}>
            <View style={[styles.fill, { width: `${fill * 100}%` }]} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
  segment: {
    flex: 1,
    height: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  current: { backgroundColor: colors.border, height: spacing.sm },
  fill: { height: '100%', backgroundColor: colors.primary },
});
