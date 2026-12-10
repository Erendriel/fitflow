import { StyleSheet, View } from 'react-native';

import { labels } from '@/features/onboarding/schemas';
import type { Plan } from '@/infrastructure/repositories/plan-repository';
import { Badge, Text } from '@/shared/components';
import { spacing } from '@/shared/theme';

import { PlanFacts } from './plan-facts';

export function PlanHeader({ plan }: { plan: Plan }) {
  return (
    <View style={styles.container}>
      <View style={styles.badges}>
        <Badge label={labels.goal[plan.goal]} tone="primary" />
        <Badge label={labels.level[plan.level]} />
        <Badge label={labels.location[plan.location]} />
      </View>
      <Text variant="title" accessibilityRole="header">
        {plan.name}
      </Text>
      <Text color="textMuted">{plan.description}</Text>
      <PlanFacts plan={plan} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
