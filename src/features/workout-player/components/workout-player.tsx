import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { usePlanSession } from '@/features/workouts/hooks/use-plans';
import type { PlanSession } from '@/infrastructure/repositories/plan-repository';
import { EmptyState, ErrorState, Skeleton, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, radius, spacing } from '@/shared/theme';

import { usePlayerClock } from '../hooks/use-player-clock';
import { useSaveSession } from '../hooks/use-save-session';
import type { PrescribedExercise } from '../services/steps';
import { launchDecision, usePlayerStore, type ActiveSession } from '../store';

import { ActiveWorkout } from './active-workout';
import { WorkoutOverview } from './workout-overview';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

const toPrescribed = (s: PlanSession): PrescribedExercise[] =>
  s.exercises.map((e) => ({
    exerciseId: e.exercise.id,
    name: e.exercise.name,
    sets: e.sets,
    reps: e.reps,
    seconds: e.seconds,
    restSeconds: e.rest_seconds,
  }));

/**
 * Entry point of the player. Resumes the persisted workout when it is this session, asks what to
 * do when another workout is unfinished, otherwise shows the overview of the plan session.
 */
export function WorkoutPlayer({ sessionId, planSessionId }: { sessionId: string; planSessionId: string }) {
  const userId = useSession().session?.user.id ?? '';
  const active = usePlayerStore((s) => s.active);
  const decision = launchDecision(active, sessionId, userId);
  const conflictId = decision === 'conflict' ? active?.sessionId : undefined;

  useEffect(() => {
    const other = usePlayerStore.getState().active;
    if (!conflictId || !other) return;
    Alert.alert(
      'Unfinished workout',
      `"${other.name}" is still open. Resume it, or discard it and start this one?`,
      [
        { text: 'Discard it', style: 'destructive', onPress: () => usePlayerStore.getState().clear() },
        {
          text: 'Resume',
          onPress: () =>
            router.replace({
              pathname: '/player/[sessionId]',
              params: { sessionId: other.sessionId, planSessionId: other.planSessionId ?? '' },
            }),
        },
      ],
      { cancelable: false },
    );
  }, [conflictId]);

  if (decision === 'resume' && active) return <SessionRunner active={active} />;
  if (decision === 'conflict') return <View style={styles.blank} />;
  return <StartScreen sessionId={sessionId} planSessionId={planSessionId} userId={userId} />;
}

function StartScreen({
  sessionId,
  planSessionId,
  userId,
}: {
  sessionId: string;
  planSessionId: string;
  userId: string;
}) {
  const plan = usePlanSession(planSessionId);

  if (plan.isPending) {
    return (
      <Screen edges={['top']}>
        <Skeleton height={40} width="70%" />
        <Skeleton height={18} width="40%" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={48} radius={radius.md} />
        ))}
      </Screen>
    );
  }
  if (plan.isError) {
    return (
      <Screen scroll={false}>
        <ErrorState message="We couldn't load this workout." onRetry={() => void plan.refetch()} />
      </Screen>
    );
  }
  const exercises = toPrescribed(plan.data);
  if (!exercises.length) {
    return (
      <Screen scroll={false}>
        <EmptyState
          title="No exercises yet"
          message="This session is still being put together."
          action={{ label: 'Go back', onPress: leave }}
        />
      </Screen>
    );
  }

  const start = () => {
    const store = usePlayerStore.getState();
    store.begin(
      { sessionId, planSessionId, name: plan.data.name, userId, estMinutes: plan.data.est_minutes },
      exercises,
    );
    store.dispatch({ type: 'START', now: Date.now() });
  };

  return (
    <WorkoutOverview
      name={plan.data.name}
      exercises={exercises}
      estMinutes={plan.data.est_minutes}
      onStart={start}
      onClose={leave}
    />
  );
}

/** A started workout: runs the clock, and saves it the moment it ends. */
function SessionRunner({ active }: { active: ActiveSession }) {
  const now = usePlayerClock(active.player);
  const { save, error } = useSaveSession();
  const ended = active.player.status === 'completed' || active.player.status === 'cancelled';

  useEffect(() => {
    if (ended) void save(active);
  }, [ended, active, save]);

  if (!ended) {
    return (
      <ActiveWorkout
        player={active.player}
        now={now}
        dispatch={usePlayerStore.getState().dispatch}
        onDiscard={() => {
          usePlayerStore.getState().clear();
          leave();
        }}
      />
    );
  }
  return (
    <Screen scroll={false} contentContainerStyle={styles.center}>
      {error ? (
        <ErrorState
          title="Couldn't save your workout"
          message="It's still here. Try again to save it."
          onRetry={() => void save(active)}
        />
      ) : (
        <>
          <ActivityIndicator color={colors.primary} />
          <Text color="textMuted" accessibilityLiveRegion="polite">
            Saving your workout…
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.bg },
  center: { justifyContent: 'center', alignItems: 'center', gap: spacing.md },
});
