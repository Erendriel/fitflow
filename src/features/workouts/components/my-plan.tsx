import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, SectionHeader, Skeleton } from '@/shared/components';
import { radius, spacing } from '@/shared/theme';

import { useActivePlan, useWeekSessions } from '../hooks/use-plans';
import { PlanHeader } from './plan-header';
import { SessionRow } from './session-row';

const openChangePlan = () => router.push('/workouts/change-plan');

/** "My plan" segment of the Workouts tab. */
export function MyPlan() {
  const active = useActivePlan();
  const week = useWeekSessions();

  if (active.isPending) return <MyPlanSkeleton />;
  if (active.isError) return <ErrorState message="We couldn't load your plan." onRetry={() => void active.refetch()} />;
  if (!active.data) {
    return (
      <EmptyState
        icon={{ ios: 'list.bullet.rectangle', android: 'list_alt' }}
        title="No plan yet"
        message="Pick a plan to see your sessions here."
        action={{ label: 'Choose a plan', onPress: openChangePlan }}
      />
    );
  }

  const { plan } = active.data;
  return (
    <View style={styles.container}>
      <PlanHeader plan={plan} />
      <SectionHeader title="Sessions" action={{ label: 'Change plan', onPress: openChangePlan }} />
      <View style={styles.list}>
        {plan.sessions.map((s) => (
          <SessionRow key={s.id} session={s} done={week.data?.planSessionIds.has(s.id)} />
        ))}
      </View>
    </View>
  );
}

function MyPlanSkeleton() {
  return (
    <View style={styles.container}>
      <Skeleton height={24} width="40%" />
      <Skeleton height={34} width="80%" />
      <Skeleton height={88} radius={radius.md} />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={72} radius={radius.md} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  list: { gap: spacing.sm },
});
