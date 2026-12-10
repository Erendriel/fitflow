import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { labels } from '@/features/onboarding/schemas';
import { lockFor, rewardErrorCopy, useBuy } from '@/features/rewards';
import { useShop, useWallet } from '@/features/retention/hooks/use-economy';
import type { ShopItem } from '@/infrastructure/repositories/economy-repository';
import type { Plan } from '@/infrastructure/repositories/plan-repository';
import { Badge, Card, EmptyState, ErrorState, Icon, Skeleton, Text } from '@/shared/components';
import { radius, spacing } from '@/shared/theme';

import { useActivePlan, useAssignPlan, usePlans } from '../hooks/use-plans';
import { avgMinutes } from './plan-facts';

const LOCK_ICON = { ios: 'lock.fill', android: 'lock' } as const;

/**
 * Every plan in the catalog; tapping one switches to it after a confirmation. Coin-priced plans the user
 * hasn't unlocked show their price and offer "Unlock for N coins", then switch.
 */
export function ChangePlan() {
  const plans = usePlans();
  const active = useActivePlan();
  const assign = useAssignPlan();
  const shop = useShop();
  const coins = useWallet().data?.coins ?? 0;
  const { buy, pendingId } = useBuy();
  const currentId = active.data?.plan.id;

  const switchTo = (plan: Plan) =>
    assign.mutate(plan.id, {
      onSuccess: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.back();
      },
      onError: (e) => {
        const copy = rewardErrorCopy(e, "Couldn't switch plans");
        Alert.alert(copy.title, copy.message);
      },
    });

  const confirm = (plan: Plan) =>
    Alert.alert(`Switch to ${plan.name}?`, 'Your current plan ends today. Your workout history is kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Switch', onPress: () => switchTo(plan) },
    ]);

  const unlock = (plan: Plan, item: ShopItem) => {
    if (coins < item.price) {
      Alert.alert(
        `Need ${item.price - coins} more coins`,
        `${plan.name} unlocks for ${item.price} coins. Finish workouts to earn more.`,
      );
      return;
    }
    buy(item, {
      title: `Unlock ${plan.name}?`,
      confirmLabel: `Unlock for ${item.price}`,
      // Unlocking is the way in: switch right away. The old plan's history is kept.
      onBought: () => switchTo(plan),
    });
  };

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
        const lock = lockFor(plan.id, shop.data, currentId);
        const busy = assign.isPending || pendingId !== undefined;
        const meta = `${labels.level[plan.level]} · ${plan.sessions_per_week}× a week · ${avgMinutes(plan)} min · ${plan.weeks} weeks`;
        return (
          <Card
            key={plan.id}
            onPress={current || busy ? undefined : lock ? () => unlock(plan, lock) : () => confirm(plan)}
            accessibilityLabel={`${plan.name}, ${labels.goal[plan.goal]}, ${meta}${current ? ', current plan' : ''}${lock ? `, locked, ${lock.price} coins` : ''}`}
            accessibilityHint={current ? undefined : lock ? `Unlocks for ${lock.price} coins, then switches` : 'Switches to this plan'}
            style={styles.card}>
            <View style={styles.titleRow}>
              <Text variant="subheading" style={styles.title}>
                {plan.name}
              </Text>
              {current && <Badge label="Current" tone="primary" />}
              {lock && (
                <View style={styles.price}>
                  <Icon name={LOCK_ICON} size={14} color="textMuted" />
                  <Text variant="label" color="textMuted">
                    {lock.price} coins
                  </Text>
                </View>
              )}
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
  price: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
