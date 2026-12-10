import { StyleSheet, View } from 'react-native';

import { addDays, startOfIsoWeekDay, type DayKey } from '@/core/dates';
import { Card, ProgressRing, Text } from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';

import type { ProgressStats } from '../services/progress';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function weeklyGoalLabel({ count, target }: ProgressStats['week']) {
  const noun = (n: number) => (n === 1 ? 'workout' : 'workouts');
  return target ? `${count} of ${target} ${noun(target)} this week` : `${count} ${noun(count)} this week`;
}

export function WeeklyGoalCard({ week, today }: { week: ProgressStats['week']; today: DayKey }) {
  const { count, target, progress, days } = week;
  const label = weeklyGoalLabel(week);
  const monday = startOfIsoWeekDay(today);
  const trained = days.flatMap((n, i) => (n ? [NAMES[i]] : []));
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <ProgressRing progress={progress} size={96} strokeWidth={9} accessibilityLabel={label}>
          <Text variant="heading">{target ? `${count}/${target}` : count}</Text>
        </ProgressRing>
        <View style={styles.copy}>
          <Text variant="caption">Weekly goal</Text>
          <Text variant="subheading">{label}</Text>
          {target !== null && (
            <Text variant="caption">
              {count >= target ? 'Goal reached. Anything more is a bonus.' : `${target - count} to go before Sunday.`}
            </Text>
          )}
        </View>
      </View>
      <View
        style={styles.days}
        accessible
        accessibilityLabel={trained.length ? `Trained this week on ${trained.join(', ')}` : 'No workouts yet this week'}>
        {days.map((n, i) => {
          const isToday = addDays(monday, i) === today;
          return (
            <View key={i} style={styles.day}>
              <View style={[styles.dot, n > 0 && styles.dotOn, isToday && styles.dotToday]} />
              <Text variant="caption" color={isToday ? 'text' : 'textMuted'}>
                {LETTERS[i]}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const DOT = spacing.md;

const styles = StyleSheet.create({
  card: { gap: spacing.xl, padding: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  copy: { flex: 1, gap: spacing.xs },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: spacing.sm, flex: 1 },
  dot: { width: DOT, height: DOT, borderRadius: radius.full, backgroundColor: colors.surfaceRaised },
  dotOn: { backgroundColor: colors.primary },
  dotToday: { borderWidth: 2, borderColor: colors.text },
});
