import { StyleSheet, View } from 'react-native';

import { StatTile } from '@/shared/components';
import { spacing } from '@/shared/theme';

import type { Plan } from '@/infrastructure/repositories/plan-repository';

export const avgMinutes = (plan: Pick<Plan, 'sessions'>) =>
  plan.sessions.length ? Math.round(plan.sessions.reduce((s, x) => s + x.est_minutes, 0) / plan.sessions.length) : 0;

/** Weeks, sessions per week and typical session length as three tiles. */
export function PlanFacts({ plan }: { plan: Plan }) {
  return (
    <View style={styles.row}>
      <StatTile label="Weeks" value={plan.weeks} />
      <StatTile label="Per week" value={plan.sessions_per_week} unit="sessions" />
      <StatTile label="Session" value={avgMinutes(plan)} unit="min" />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.sm } });
