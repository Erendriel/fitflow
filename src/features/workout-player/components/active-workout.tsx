import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, IconButton, Text } from '@/shared/components';
import { colors, motion, radius, spacing } from '@/shared/theme';

import {
  activeMs,
  canTransition,
  currentStep,
  stepRemainingMs,
  type PlayerEvent,
  type PlayerState,
} from '../services/session-machine';
import type { WorkStep } from '../services/steps';
import { formatClock, spokenClock } from '../services/summary';

import { ControlButton } from './control-button';
import { confirmEndWorkout } from './end-workout';
import { RestPanel, WorkPanel } from './step-panels';
import { WorkoutProgress } from './workout-progress';

export type ActiveWorkoutProps = {
  player: PlayerState;
  now: number;
  dispatch: (event: PlayerEvent) => void;
  onDiscard: () => void;
};

/** The in-progress / paused player. Pure view over the machine state: every action is an event. */
export function ActiveWorkout({ player, now, dispatch, onDiscard }: ActiveWorkoutProps) {
  const step = currentStep(player);
  const exercise = player.exercises[step.exerciseIndex];
  const paused = player.status === 'paused';
  const remaining = stepRemainingMs(player, now);
  const send = (type: Exclude<PlayerEvent['type'], 'COMPLETE_STEP'>) => dispatch({ type, now: Date.now() });

  // Reps typed for this set; a new step starts again from its target.
  const [draft, setDraft] = useState<{ stepIndex: number; reps: number } | null>(null);
  const reps =
    draft?.stepIndex === player.stepIndex ? draft.reps : step.kind === 'work' ? (step.reps ?? 0) : 0;

  const nextStep = player.steps[player.stepIndex + 1];
  const next =
    step.kind === 'rest' && nextStep?.kind === 'work'
      ? { exercise: player.exercises[nextStep.exerciseIndex], step: nextStep as WorkStep }
      : null;

  // One announcement per step change instead of a live countdown that would talk every tick.
  const announcement =
    step.kind === 'rest'
      ? `Rest, ${spokenClock(step.seconds * 1000)}.${next ? ` Up next: ${next.exercise.name}.` : ''}`
      : `${exercise.name}, set ${step.set} of ${step.totalSets}${step.reps !== null ? `, ${step.reps} reps` : step.seconds !== null ? `, ${spokenClock(step.seconds * 1000)}` : ''}.`;
  const announce = useEffectEvent(() => AccessibilityInfo.announceForAccessibility(announcement));
  useEffect(() => announce(), [player.stepIndex]);

  const endWorkout = () =>
    confirmEndWorkout(player, {
      finish: () => send('FINISH'),
      cancel: () => send('CANCEL'),
      discard: onDiscard,
    });

  // The screen must not sleep mid-set; released automatically when the workout unmounts.
  useKeepAwake();
  // Android back goes through the same confirmation as the close button, never straight out.
  const onBack = useEffectEvent(() => {
    endWorkout();
    return true;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => sub.remove();
  }, []);

  const primary =
    step.kind === 'rest'
      ? { title: 'Skip rest', onPress: () => dispatch({ type: 'COMPLETE_STEP', now: Date.now() }) }
      : {
          title: 'Done set',
          onPress: () =>
            dispatch({ type: 'COMPLETE_STEP', now: Date.now(), reps: step.reps !== null ? reps : undefined }),
        };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <IconButton
          icon={{ ios: 'xmark', android: 'close' }}
          accessibilityLabel="End workout"
          onPress={endWorkout}
        />
        <WorkoutProgress player={player} />
        <Text
          variant="label"
          color="textMuted"
          style={styles.elapsed}
          accessibilityLabel={`Workout time ${spokenClock(activeMs(player, now))}`}>
          {formatClock(activeMs(player, now))}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View key={player.stepIndex} entering={FadeIn.duration(motion.base)}>
          {step.kind === 'rest' ? (
            <RestPanel step={step} remainingMs={remaining ?? 0} next={next} />
          ) : (
            <WorkPanel
              step={step}
              exercise={exercise}
              remainingMs={remaining}
              reps={reps}
              onRepsChange={(r) => setDraft({ stepIndex: player.stepIndex, reps: r })}
            />
          )}
        </Animated.View>
      </ScrollView>

      <View style={styles.footer}>
        {paused && (
          <View style={styles.paused} accessibilityLiveRegion="polite">
            <Text variant="label" color="primary">
              Paused
            </Text>
          </View>
        )}
        <Button
          title={primary.title}
          size="lg"
          disabled={!canTransition(player, 'COMPLETE_STEP')}
          onPress={primary.onPress}
        />
        <View style={styles.controls}>
          <ControlButton
            icon={{ ios: 'backward.end.fill', android: 'skip_previous' }}
            label="Previous"
            disabled={!canTransition(player, 'PREVIOUS_EXERCISE') || step.exerciseIndex === 0}
            onPress={() => send('PREVIOUS_EXERCISE')}
          />
          <ControlButton
            icon={
              paused ? { ios: 'play.fill', android: 'play_arrow' } : { ios: 'pause.fill', android: 'pause' }
            }
            label={paused ? 'Resume' : 'Pause'}
            prominent
            onPress={() => send(paused ? 'RESUME' : 'PAUSE')}
          />
          <ControlButton
            icon={{ ios: 'forward.end.fill', android: 'skip_next' }}
            label="Skip exercise"
            disabled={!canTransition(player, 'SKIP_EXERCISE')}
            onPress={() => send('SKIP_EXERCISE')}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  elapsed: { fontVariant: ['tabular-nums'], minWidth: spacing.xxxl },
  content: { padding: spacing.lg, paddingTop: spacing.xl },
  footer: { gap: spacing.lg, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  paused: {
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceRaised,
  },
  controls: { flexDirection: 'row', justifyContent: 'space-around' },
});
