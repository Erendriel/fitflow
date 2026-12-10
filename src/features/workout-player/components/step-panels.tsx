import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { demoFor, ExerciseDemo } from '@/features/coach';
import { useExercise } from '@/features/exercises';
import { ExerciseImage } from '@/features/exercises/components/exercise-image';
import { useCoachChoice } from '@/features/retention/hooks/use-economy';
import { Text } from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';

import type { PrescribedExercise, RestStep, WorkStep } from '../services/steps';

import { Countdown } from './countdown';
import { ExerciseInstructions } from './exercise-instructions';
import { RepStepper } from './rep-stepper';

const RING = 240;
const DEMO_SIZE = 200;
const URGENT_MS = 3_000;

/** Catalog photo when available, category glyph otherwise (also offline without the catalog). */
function Photo({
  exerciseId,
  style,
  iconSize,
}: {
  exerciseId: string;
  style: StyleProp<ViewStyle>;
  iconSize: number;
}) {
  const catalog = useExercise(exerciseId).data;
  return (
    <ExerciseImage
      exercise={catalog ?? { image_url: null, category: 'full_body' }}
      iconSize={iconSize}
      style={style}
    />
  );
}

export function WorkPanel({
  step,
  exercise,
  remainingMs,
  reps,
  onRepsChange,
}: {
  step: WorkStep;
  exercise: PrescribedExercise;
  remainingMs: number | null;
  reps: number;
  onRepsChange: (reps: number) => void;
}) {
  const catalog = useExercise(exercise.exerciseId).data;
  const coach = useCoachChoice().data?.coach ?? 'bro';
  const slug = catalog && demoFor(catalog.slug) ? catalog.slug : null;
  return (
    <View style={styles.panel}>
      {remainingMs === null &&
        (slug ? (
          <View style={[styles.hero, styles.demo]}>
            <ExerciseDemo slug={slug} coach={coach} size={DEMO_SIZE} />
          </View>
        ) : (
          <Photo exerciseId={exercise.exerciseId} iconSize={56} style={styles.hero} />
        ))}
      <View style={styles.titles}>
        <Text variant="caption" accessibilityRole="header">
          Set {step.set} of {step.totalSets}
        </Text>
        <Text variant="title">{exercise.name}</Text>
      </View>
      {remainingMs !== null ? (
        <View style={styles.center}>
          <Countdown
            remainingMs={remainingMs}
            totalMs={(step.seconds ?? 0) * 1000}
            label={exercise.name}
            size={RING}
            urgent={remainingMs <= URGENT_MS}
          />
        </View>
      ) : (
        step.reps !== null && <RepStepper value={reps} target={step.reps} onChange={onRepsChange} />
      )}
      {catalog && <ExerciseInstructions exercise={catalog} />}
    </View>
  );
}

export function RestPanel({
  step,
  remainingMs,
  next,
}: {
  step: RestStep;
  remainingMs: number;
  next: { exercise: PrescribedExercise; step: WorkStep } | null;
}) {
  const urgent = remainingMs <= URGENT_MS;
  return (
    <View style={styles.panel}>
      <View style={styles.titles}>
        <Text variant="caption" color={urgent ? 'primary' : 'textMuted'}>
          {urgent ? 'Get ready' : 'Breathe and recover'}
        </Text>
        <Text variant="title" accessibilityRole="header">
          Rest
        </Text>
      </View>
      <View style={styles.center}>
        <Countdown
          remainingMs={remainingMs}
          totalMs={step.seconds * 1000}
          label="Rest"
          size={RING}
          urgent={urgent}
        />
      </View>
      {next && (
        <View
          style={styles.next}
          accessible
          accessibilityLabel={`Up next: ${next.exercise.name}, set ${next.step.set} of ${next.step.totalSets}`}>
          <Photo exerciseId={next.exercise.exerciseId} iconSize={24} style={styles.thumb} />
          <View style={styles.flex}>
            <Text variant="caption">Up next</Text>
            <Text variant="subheading" numberOfLines={1}>
              {next.exercise.name}
            </Text>
            <Text variant="caption">
              Set {next.step.set} of {next.step.totalSets}
              {next.step.reps !== null ? ` · ${next.step.reps} reps` : ` · ${next.step.seconds} s`}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.xl },
  hero: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  demo: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: spacing.sm },
  titles: { gap: spacing.xs },
  center: { alignItems: 'center' },
  next: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: spacing.xxxl + spacing.lg, height: spacing.xxxl + spacing.lg, borderRadius: radius.sm },
  flex: { flex: 1, gap: spacing.xs / 2 },
});
