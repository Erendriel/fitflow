import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Card, Icon, ProgressRing, Skeleton, Text } from '@/shared/components';
import { motion, radius, spacing } from '@/shared/theme';

import { useProgressStats } from '../hooks/use-progress';
import { evaluateAchievements, newlyUnlocked } from '../services/achievements';
import { ACHIEVEMENT_ICONS } from './achievements-grid';
import { weeklyGoalLabel } from './weekly-goal-card';

/**
 * Secondary section for the workout summary: this week's goal, the streak, and achievements
 * unlocked by `sessionId` (stats with vs. without that session). Loads its own data and stays
 * quiet on error, since the summary itself must not fail because of it.
 */
export function SummaryProgress({ sessionId }: { sessionId: string }) {
  const { stats, sessions, isPending, isError } = useProgressStats();
  if (isError) return null;
  if (isPending || !stats || !sessions) return <Skeleton height={96} radius={radius.md} />;

  const unlocked = newlyUnlocked(
    evaluateAchievements(sessions.filter((s) => s.id !== sessionId)),
    stats.achievements,
  );
  const { week, streak } = stats;

  return (
    <View style={styles.container}>
      <Card style={styles.row}>
        <ProgressRing progress={week.progress} size={56} strokeWidth={6} accessibilityLabel={weeklyGoalLabel(week)}>
          <Text variant="label">{week.target ? `${week.count}/${week.target}` : week.count}</Text>
        </ProgressRing>
        <View style={styles.flex}>
          <Text variant="subheading">{weeklyGoalLabel(week)}</Text>
          <Text variant="caption">
            {streak.current} day{streak.current === 1 ? '' : 's'} streak
          </Text>
        </View>
      </Card>
      {unlocked.map((a, i) => (
        <Animated.View key={a.code} entering={FadeInDown.delay(i * motion.fast).duration(motion.base)}>
          <Card style={styles.row} accessible accessibilityLabel={`Achievement unlocked: ${a.title}. ${a.requirement}`}>
            <Icon name={ACHIEVEMENT_ICONS[a.code]} size={28} color="primary" />
            <View style={styles.flex}>
              <Text variant="caption" color="primary">
                Achievement unlocked
              </Text>
              <Text variant="subheading">{a.title}</Text>
              <Text variant="caption">{a.requirement}</Text>
            </View>
          </Card>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1, gap: spacing.xs / 2 },
});
