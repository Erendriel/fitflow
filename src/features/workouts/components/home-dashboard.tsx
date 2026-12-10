import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { labels } from '@/features/onboarding/schemas';
import { useProfile } from '@/features/profile/hooks/use-profile';
import type { ActivePlan } from '@/infrastructure/repositories/plan-repository';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  ProgressRing,
  Skeleton,
  Text,
} from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, radius, spacing } from '@/shared/theme';

// File import (not the feature index): the player feature imports workouts hooks.
import { ResumeWorkoutCard } from '@/features/workout-player/components/resume-workout-card';

import { useActivePlan, useWeekSessions } from '../hooks/use-plans';
import { greeting } from '../services/greeting';
import { nextSession } from '../services/next-workout';
import { sessionMeta } from './session-row';

export function HomeDashboard() {
  const profile = useProfile();
  const active = useActivePlan();
  const week = useWeekSessions();
  const refresh = () => void Promise.all([active.refetch(), week.refetch(), profile.refetch()]);

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={active.isRefetching} onRefresh={refresh} tintColor={colors.primary} />
      }
      contentContainerStyle={styles.content}>
      <View style={styles.greeting}>
        <Text variant="caption">
          {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {greeting(new Date().getHours(), profile.data?.name)}
        </Text>
      </View>

      <ResumeWorkoutCard />

      {active.isPending ? (
        <HomeSkeleton />
      ) : active.isError ? (
        <ErrorState message="We couldn't load your plan." onRetry={() => void active.refetch()} />
      ) : !active.data ? (
        <EmptyState
          icon={{ ios: 'figure.run', android: 'directions_run' }}
          title="No active plan"
          message="Choose a plan to get your next workout here."
          action={{ label: 'Choose a plan', onPress: () => router.push('/workouts/change-plan') }}
        />
      ) : (
        <>
          {week.isError && (
            <View style={styles.inlineError} accessibilityRole="alert">
              <Text variant="caption" color="error" style={styles.flex}>
                We couldn&apos;t load this week&apos;s workouts.
              </Text>
              <Button title="Retry" variant="ghost" onPress={() => void week.refetch()} />
            </View>
          )}
          <NextWorkout active={active.data} done={week.data?.planSessionIds} loading={week.isPending} />
          <WeeklyTarget target={active.data.plan.sessions_per_week} count={week.data?.count} />
          <PlanCard active={active.data} />
        </>
      )}
    </Screen>
  );
}

function NextWorkout({
  active,
  done,
  loading,
}: {
  active: ActivePlan;
  done?: ReadonlySet<string>;
  loading: boolean;
}) {
  if (loading) return <Skeleton height={148} radius={radius.md} />;
  const next = nextSession(active.plan.sessions, done ?? new Set());
  if (!next) return null; // a plan without sessions: nothing to start
  const { session, weekComplete } = next;
  return (
    <Card
      onPress={() => router.push({ pathname: '/plan-session/[id]', params: { id: session.id } })}
      accessibilityLabel={`${weekComplete ? 'Week complete. Go again' : 'Next workout'}: ${session.name}, ${sessionMeta(session)}`}
      accessibilityHint="Opens the workout"
      testID="next-workout-card"
      style={styles.next}>
      <Text variant="caption" color="primary" style={styles.eyebrow}>
        {weekComplete ? 'Week complete · Go again' : `Next workout · Day ${session.position}`}
      </Text>
      <Text variant="heading">{session.name}</Text>
      <View style={styles.nextFooter}>
        <Text variant="caption" style={styles.flex}>
          {sessionMeta(session)}
        </Text>
        <View style={styles.go}>
          <Icon name={{ ios: 'play.fill', android: 'play_arrow' }} size={18} color="onPrimary" />
        </View>
      </View>
    </Card>
  );
}

function WeeklyTarget({ target, count }: { target: number; count?: number }) {
  const value = count ?? 0;
  return (
    <Card style={styles.weekly}>
      <ProgressRing
        progress={target ? value / target : 0}
        size={64}
        strokeWidth={6}
        accessibilityLabel={`${value} of ${target} workouts this week`}>
        <Text variant="label">
          {value}/{target}
        </Text>
      </ProgressRing>
      <View style={styles.flex}>
        <Text variant="subheading">Weekly target</Text>
        <Text variant="caption">
          {value >= target
            ? 'Target hit. Anything more is a bonus.'
            : `${target - value} more to hit your ${target} this week.`}
        </Text>
      </View>
    </Card>
  );
}

function PlanCard({ active }: { active: ActivePlan }) {
  const { plan } = active;
  return (
    <Card
      onPress={() => router.push('/workouts')}
      accessibilityLabel={`Your plan: ${plan.name}`}
      accessibilityHint="Shows all sessions in your plan"
      style={styles.plan}>
      <View style={styles.flex}>
        <Text variant="caption">Your plan</Text>
        <Text variant="subheading">{plan.name}</Text>
        <Text variant="caption">
          {labels.level[plan.level]} · {labels.goal[plan.goal]} · {plan.weeks} weeks
        </Text>
      </View>
      <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} color="textMuted" />
    </Card>
  );
}

function HomeSkeleton() {
  return (
    <View style={styles.content}>
      <Skeleton height={148} radius={radius.md} />
      <Skeleton height={96} radius={radius.md} />
      <Skeleton height={80} radius={radius.md} />
    </View>
  );
}

const GO = spacing.xxxl - spacing.xs;

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  greeting: { gap: spacing.xs, paddingTop: spacing.sm },
  flex: { flex: 1 },
  inlineError: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  next: { gap: spacing.sm, backgroundColor: colors.surfaceRaised, padding: spacing.xl },
  eyebrow: { fontWeight: '600' },
  nextFooter: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  go: {
    width: GO,
    height: GO,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekly: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  plan: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
