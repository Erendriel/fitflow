import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { labels } from '@/features/onboarding/schemas';
import type { Plan } from '@/infrastructure/repositories/plan-repository';
import { Badge, Card, EmptyState, ErrorState, Skeleton, Text } from '@/shared/components';
import { radius, spacing } from '@/shared/theme';

import { useActivePlan, useAssignPlan, usePlans } from '../hooks/use-plans';
import { avgMinutes } from './plan-facts';

/** Every plan in the catalog; tapping one switches to it after a confirmation. */
export function ChangePlan() {
  const plans = usePlans();
  const active = useActivePlan();
  const assign = useAssignPlan();
  const currentId = active.data?.plan.id;

  const confirm = (plan: Plan) =>
    Alert.alert(`Switch to ${plan.name}?`, 'Your current plan ends today. Your workout history is kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Switch',
        onPress: () =>
          assign.mutate(plan.id, {
            onSuccess: () => {
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              router.back();
            },
            onError: () => Alert.alert("Couldn't switch plans", 'Check your connection and try again.'),
          }),
      },
    ]);

  if (plans.isPending) {
    return (
      <View style={styles.list}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={96} radius={radius.md} />
        ))}
      </View>
    );
  }
  if (plans.isError) return <ErrorState message="We couldn't load the plans." onRetry={() => void plans.refetch()} />;
  if (!plans.data.length) return <EmptyState title="No plans available" message="Check back soon." />;

  return (
    <View style={styles.list}>
      {plans.data.map((plan) => {
        const current = plan.id === currentId;
        const meta = `${labels.level[plan.level]} · ${plan.sessions_per_week}× a week · ${avgMinutes(plan)} min · ${plan.weeks} weeks`;
        return (
          <Card
            key={plan.id}
            onPress={current || assign.isPending ? undefined : () => confirm(plan)}
            accessibilityLabel={`${plan.name}, ${labels.goal[plan.goal]}, ${meta}${current ? ', current plan' : ''}`}
            accessibilityHint={current ? undefined : 'Switches to this plan'}
            style={styles.card}>
            <View style={styles.titleRow}>
              <Text variant="subheading" style={styles.title}>
                {plan.name}
              </Text>
              {current && <Badge label="Current" tone="primary" />}
            </View>
            <Text variant="caption">
              {labels.goal[plan.goal]} · {labels.location[plan.location]}
            </Text>
            <Text variant="caption">{meta}</Text>
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  card: { gap: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
});
