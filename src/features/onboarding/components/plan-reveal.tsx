import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import type { Recommendation } from '@/features/recommendation/services/recommend';
import { PlanFacts } from '@/features/workouts/components/plan-facts';
import type { Plan } from '@/infrastructure/repositories/plan-repository';
import { Badge, Button, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { motion, spacing } from '@/shared/theme';

const badge: Record<Recommendation['reason'], string> = {
  exact: 'Made for you',
  closest: 'Your best match',
  fallback: 'A place to start',
};

type Props = { plan: Plan; recommendation: Recommendation; onStart: () => void };

export function PlanReveal({ plan, recommendation, onStart }: Props) {
  const reducedMotion = useReducedMotion();
  const enter = (i: number) =>
    reducedMotion ? undefined : FadeInDown.duration(motion.slow).delay(i * motion.fast);

  return (
    <Screen edges={['top', 'bottom']} contentContainerStyle={styles.content}>
      <View style={styles.body}>
        <Animated.View entering={enter(0)} style={styles.head}>
          <Badge label={badge[recommendation.reason]} tone="primary" />
          <Text variant="display" accessibilityRole="header">
            {plan.name}
          </Text>
          <Text color="textMuted">{plan.description}</Text>
        </Animated.View>
        <Animated.View entering={enter(1)}>
          <PlanFacts plan={plan} />
        </Animated.View>
        <Animated.View entering={enter(2)} style={styles.why}>
          <Text variant="label">Why this plan</Text>
          <Text color="textMuted">{recommendation.explanation}</Text>
        </Animated.View>
      </View>
      <Animated.View entering={enter(3)}>
        <Button title="Start" size="lg" onPress={onStart} accessibilityHint="Opens your home screen" />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  body: { gap: spacing.xl, paddingTop: spacing.xxxl },
  head: { gap: spacing.md },
  why: { gap: spacing.xs },
});
