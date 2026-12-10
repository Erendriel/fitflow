import type { ReactNode } from 'react';
import { router, Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, View } from 'react-native';

import { demoFor, ExerciseDemo } from '@/features/coach';
import { useCoachChoice } from '@/features/retention/hooks/use-economy';
import { Badge, Button, EmptyState, ErrorState, SectionHeader, Skeleton, StatTile, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, radius, spacing } from '@/shared/theme';

import { useExercise } from '../hooks/use-exercises';
import type { Exercise } from '../schemas';
import { categoryLabels, difficultyLabels, equipmentLabels } from '../services/labels';
import { ExerciseImage } from './exercise-image';
import { FavoriteButton } from './favorite-toggle';

export function ExerciseDetail({ id }: { id: string }) {
  const query = useExercise(id);

  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) {
    return (
      <Screen scroll={false} edges={[]}>
        <ErrorState
          title="Couldn't load this exercise"
          message="Check your connection and try again."
          onRetry={() => void query.refetch()}
        />
      </Screen>
    );
  }
  if (!query.data) {
    return (
      <Screen scroll={false} edges={[]}>
        <EmptyState
          icon={{ ios: 'questionmark.circle', android: 'help' }}
          title="Exercise not found"
          message="It may have been removed from the library."
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </Screen>
    );
  }
  return <DetailContent exercise={query.data} />;
}

function DetailContent({ exercise }: { exercise: Exercise }) {
  const coach = useCoachChoice().data?.coach ?? 'bro';
  const target =
    exercise.default_reps != null
      ? { label: 'Default reps', value: exercise.default_reps, unit: 'reps' }
      : { label: 'Default duration', value: exercise.default_seconds ?? 0, unit: 'sec' };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ headerRight: () => <FavoriteButton exerciseId={exercise.id} /> }} />
      {demoFor(exercise.slug) ? (
        <View style={[styles.hero, styles.demo]}>
          <ExerciseDemo slug={exercise.slug} coach={coach} size={DEMO_SIZE} />
        </View>
      ) : (
        <ExerciseImage exercise={exercise} iconSize={56} style={styles.hero} />
      )}

      <View style={styles.titleBlock}>
        <Text variant="title" accessibilityRole="header">
          {exercise.name}
        </Text>
        <View style={styles.wrapRow}>
          <Badge label={categoryLabels[exercise.category]} tone="primary" />
          <Badge label={difficultyLabels[exercise.difficulty]} />
          {exercise.equipment.map((e) => (
            <Badge key={e} label={equipmentLabels[e]} />
          ))}
        </View>
      </View>

      <Text color="textMuted">{exercise.description}</Text>

      <View style={styles.wrapRow}>
        <StatTile label={target.label} value={target.value} unit={target.unit} />
      </View>

      {exercise.muscle_groups.length > 0 && (
        <Section title="Muscles worked">
          <View style={styles.wrapRow}>
            {exercise.muscle_groups.map((m) => (
              <Badge key={m} label={m.charAt(0).toUpperCase() + m.slice(1)} />
            ))}
          </View>
        </Section>
      )}

      {exercise.instructions.length > 0 && (
        <Section title="How to do it">
          {exercise.instructions.map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={styles.stepNumber}>
                <Text variant="caption" color="primary" style={styles.stepNumberText}>
                  {i + 1}
                </Text>
              </View>
              <Text style={styles.flex}>{step}</Text>
            </View>
          ))}
        </Section>
      )}

      {exercise.tips.length > 0 && (
        <Section title="Tips">
          {exercise.tips.map((tip, i) => (
            <View key={i} style={styles.step}>
              <View style={styles.bullet} />
              <Text style={styles.flex}>{tip}</Text>
            </View>
          ))}
        </Section>
      )}

      {exercise.video_url && (
        <Button
          title="Watch video"
          variant="secondary"
          icon={{ ios: 'play.circle', android: 'play_circle' }}
          accessibilityHint="Opens the video in a browser"
          onPress={() => void WebBrowser.openBrowserAsync(exercise.video_url!)}
        />
      )}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      {children}
    </View>
  );
}

function DetailSkeleton() {
  return (
    <Screen scroll={false} edges={[]}>
      <Skeleton height={0} radius={radius.md} style={styles.hero} />
      <Skeleton height={34} width="70%" />
      <Skeleton height={22} width="50%" />
      <Skeleton height={88} radius={radius.md} />
      <Skeleton height={120} radius={radius.md} />
    </Screen>
  );
}

const STEP_SIZE = 24;
const DEMO_SIZE = 220;

const styles = StyleSheet.create({
  hero: { width: '100%', height: undefined, aspectRatio: 4 / 3, borderRadius: radius.md },
  demo: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', padding: spacing.sm },
  titleBlock: { gap: spacing.md },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  section: { gap: spacing.md, marginTop: spacing.sm },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNumber: {
    width: STEP_SIZE,
    height: STEP_SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontWeight: '700' },
  bullet: {
    width: spacing.xs + spacing.xs / 2,
    height: spacing.xs + spacing.xs / 2,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    marginTop: spacing.sm, // optical: centers the dot on the first line of body text
    marginHorizontal: spacing.sm,
  },
  flex: { flex: 1 },
});
