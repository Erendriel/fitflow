import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { PlanSessionSummary } from '@/infrastructure/repositories/plan-repository';
import { Badge, Card, Icon, Text } from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';

type Props = { session: PlanSessionSummary; done?: boolean };

export const sessionMeta = (s: PlanSessionSummary) =>
  `${s.exercises.length} exercises · ${s.est_minutes} min`;

/** One plan session; opens its detail screen. */
export function SessionRow({ session, done = false }: Props) {
  return (
    <Card
      onPress={() => router.push({ pathname: '/plan-session/[id]', params: { id: session.id } })}
      accessibilityLabel={`Day ${session.position}, ${session.name}, ${sessionMeta(session)}${done ? ', done this week' : ''}`}
      accessibilityHint="Opens the workout"
      style={styles.row}>
      <View style={[styles.index, done && styles.indexDone]}>
        <Text variant="label" color={done ? 'onPrimary' : 'text'}>
          {session.position}
        </Text>
      </View>
      <View style={styles.copy}>
        <Text variant="subheading">{session.name}</Text>
        <Text variant="caption">{sessionMeta(session)}</Text>
      </View>
      {done && <Badge label="Done" tone="success" />}
      <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} color="textMuted" />
    </Card>
  );
}

const INDEX = spacing.xxl + spacing.xs;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  index: {
    width: INDEX,
    height: INDEX,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexDone: { backgroundColor: colors.primary },
  copy: { flex: 1, gap: spacing.xs / 2 },
});
