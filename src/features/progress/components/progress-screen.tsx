import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { StoredSession } from '@/infrastructure/repositories/session-repository';
import { EmptyState, ErrorState, SectionHeader, Skeleton, StatTile } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { motion, radius, spacing } from '@/shared/theme';

import { useProgressStats } from '../hooks/use-progress';
import type { ProgressStats } from '../services/progress';
import { AchievementsGrid } from './achievements-grid';
import { HistoryList } from './history-list';
import { StreakCard } from './streak-card';
import { WeeklyChart } from './weekly-chart';
import { WeeklyGoalCard } from './weekly-goal-card';

const HISTORY_PREVIEW = 5;

export function ProgressScreen() {
  const { stats, sessions, isPending, isError, refetch } = useProgressStats();
  return (
    <Screen edges={[]} contentInsetAdjustmentBehavior="automatic">
      {isError ? (
        <ErrorState message="We couldn't load your workouts." onRetry={() => void refetch()} />
      ) : isPending || !stats || !sessions ? (
        <ProgressSkeleton />
      ) : stats.totals.workouts === 0 ? (
        <EmptyState
          icon={{ ios: 'chart.bar.fill', android: 'bar_chart' }}
          title="No workouts yet"
          message="Finish a workout and your streak, weekly goal and achievements show up here."
          action={{ label: 'Start your first workout', onPress: () => router.push('/workouts') }}
        />
      ) : (
        <ProgressView stats={stats} sessions={sessions} />
      )}
    </Screen>
  );
}

export function ProgressView({ stats, sessions }: { stats: ProgressStats; sessions: readonly StoredSession[] }) {
  const [showAll, setShowAll] = useState(false);
  const { totals } = stats;
  const canExpand = sessions.length > HISTORY_PREVIEW;
  return (
    <Animated.View entering={FadeIn.duration(motion.base)} style={styles.sections}>
      <WeeklyGoalCard week={stats.week} today={stats.today} />
      <StreakCard {...stats.streak} />
      <View style={styles.tiles}>
        <StatTile label="Workouts" value={totals.workouts} />
        <StatTile label="Minutes" value={totals.totalMinutes} />
        <StatTile label="Avg length" value={totals.averageMinutes} unit="min" />
      </View>

      <Section title="Activity">
        <WeeklyChart weeks={stats.weeks} target={stats.week.target} />
      </Section>

      <Section title="Achievements">
        <AchievementsGrid achievements={stats.achievements} />
      </Section>

      <Section
        title="History"
        action={canExpand ? { label: showAll ? 'Show less' : 'Show all', onPress: () => setShowAll(!showAll) } : undefined}>
        {/* shortcut: renders every row when expanded; move to a FlatList screen if histories reach the hundreds. */}
        <HistoryList sessions={showAll ? sessions : sessions.slice(0, HISTORY_PREVIEW)} />
      </Section>
    </Animated.View>
  );
}

function Section({ title, action, children }: { title: string; action?: { label: string; onPress: () => void }; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} action={action} />
      {children}
    </View>
  );
}

function ProgressSkeleton() {
  return (
    <View style={styles.sections}>
      <Skeleton height={196} radius={radius.md} />
      <Skeleton height={88} radius={radius.md} />
      <View style={styles.tiles}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={88} radius={radius.md} style={styles.flex} />
        ))}
      </View>
      <Skeleton height={200} radius={radius.md} />
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: spacing.lg, paddingBottom: spacing.xxl },
  section: { gap: spacing.xs, marginTop: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
