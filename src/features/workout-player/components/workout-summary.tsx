import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useExercises } from '@/features/exercises';
import { useAskForRemindersAfterWorkout } from '@/features/notifications';
import { SummaryProgress } from '@/features/progress';
import { SessionReward } from '@/features/retention/components/session-reward';
import { formatDuration } from '@/features/workouts/services/format';
import { Badge, Button, EmptyState, ErrorState, Skeleton, StatTile, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, radius, spacing } from '@/shared/theme';

import { useSessionSummary } from '../hooks/use-session-summary';
import { motivationalMessage, outcomeLabel, outcomeOf } from '../services/summary';

const goHome = () => router.dismissTo('/');

export function WorkoutSummary({ sessionId }: { sessionId: string }) {
  const summary = useSessionSummary(sessionId);
  const catalog = useExercises().data?.data;
  const insets = useSafeAreaInsets();
  useAskForRemindersAfterWorkout(summary.data?.session?.status === 'completed');

  if (summary.isPending) {
    return (
      <Screen>
        <Skeleton height={40} width="60%" />
        <Skeleton height={22} width="80%" />
        <Skeleton height={96} radius={radius.md} />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={48} radius={radius.md} />
        ))}
      </Screen>
    );
  }
  if (summary.isError) {
    return (
      <Screen scroll={false}>
        <ErrorState message="We couldn't load this workout." onRetry={() => void summary.refetch()} />
      </Screen>
    );
  }
  const { session, exercises } = summary.data;
  if (!session) {
    return (
      <Screen scroll={false}>
        <EmptyState title="Workout not found" action={{ label: 'Back to Home', onPress: goHome }} />
      </Screen>
    );
  }

  const done = exercises.filter((e) => !e.skipped).length;
  const total = exercises.length;
  const outcome = outcomeOf(session.status, done, total);
  const nameOf = (id: string) => catalog?.find((e) => e.id === id)?.name ?? 'Exercise';

  return (
    <View style={styles.fill}>
      <Screen contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <Badge label={outcomeLabel[outcome]} tone={outcome === 'completed' ? 'success' : 'neutral'} />
          <Text variant="display" accessibilityRole="header">
            {session.name}
          </Text>
          <Text color="textMuted">{motivationalMessage(outcome, total ? done / total : 0, session.id)}</Text>
        </View>

        <View style={styles.stats}>
          <StatTile label="Active time" value={formatDuration(session.activeSeconds)} />
          <StatTile label="Exercises" value={`${done}/${total}`} />
        </View>

        <SessionReward session={session} exercises={exercises} />

        <SummaryProgress sessionId={sessionId} />

        <View>
          {exercises.map((e) => {
            const result = e.skipped
              ? 'Skipped'
              : [
                  `${e.sets_done} ${e.sets_done === 1 ? 'set' : 'sets'}`,
                  e.reps_done !== null ? `${e.reps_done} reps` : null,
                  e.seconds_done !== null ? formatDuration(e.seconds_done) : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
            return (
              <View
                key={e.position}
                style={styles.row}
                accessible
                accessibilityLabel={`${nameOf(e.exercise_id)}: ${result}`}>
                <Text variant="subheading" style={styles.flex} color={e.skipped ? 'textMuted' : 'text'}>
                  {nameOf(e.exercise_id)}
                </Text>
                <Text variant="caption">{result}</Text>
              </View>
            );
          })}
        </View>
      </Screen>
      <View style={[styles.footer, { bottom: insets.bottom + spacing.lg }]}>
        <Button title="Done" size="lg" onPress={goHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  content: { gap: spacing.xl, paddingBottom: spacing.xxxl * 2 }, // room for the floating Done button
  head: { gap: spacing.sm, alignItems: 'flex-start' },
  stats: { flexDirection: 'row', gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  flex: { flex: 1 },
  footer: { position: 'absolute', left: spacing.lg, right: spacing.lg },
});
