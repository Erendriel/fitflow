import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { toLocalDay } from '@/core/dates';
import { CoachArt, COACHES } from '@/features/coach';
import { useSessions } from '@/features/progress';
import type { StoredSession } from '@/infrastructure/repositories/session-repository';
import { Card, Icon, Text } from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';

import { useCoachChoice, useWallet } from '../hooks/use-economy';
import { pickLine } from '../services/mood';
import { levelFromXp } from '../services/levels';
import { expectedReward, MIN_REWARD_SECONDS, rewardLabel } from './reward-math';

const FIGURE = 120;

type Props = { session: StoredSession; exercises: readonly { skipped: number | boolean }[] };

/**
 * The summary's reward moment: the hyped coach, the coins and XP this session should earn, and a level-up
 * when the wallet crosses a level. The server pays on sync; until the wallet moves this says "Syncing…".
 */
export function SessionReward({ session, exercises }: Props) {
  const choice = useCoachChoice().data;
  const wallet = useWallet().data;
  const sessions = useSessions().data;
  // shortcut: "before" is the first wallet seen on this screen; if the sync already landed before it loaded,
  // the note stays on "Syncing…". Upgrade: read the xp_ledger row whose ref is this session id.
  const [before, setBefore] = useState(wallet);
  if (!before && wallet) setBefore(wallet);

  const day = toLocalDay(session.startedAt);
  const reward = expectedReward({
    status: session.status,
    activeSeconds: session.activeSeconds,
    anySkipped: exercises.some((e) => !!e.skipped),
    hasExercises: exercises.length > 0,
    rewardedEarlierToday: (sessions ?? []).filter(
      (s) =>
        s.id !== session.id &&
        s.status === 'completed' &&
        s.activeSeconds >= MIN_REWARD_SECONDS &&
        s.startedAt < session.startedAt &&
        toLocalDay(s.startedAt) === day,
    ).length,
  });
  const synced = !!before && !!wallet && wallet.xp > before.xp;
  const levelUp = synced && levelFromXp(wallet.xp).level > levelFromXp(before.xp).level ? levelFromXp(wallet.xp).level : null;

  useEffect(() => {
    if (levelUp) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [levelUp]);

  if (session.status !== 'completed') return null;
  const coach = choice?.coach ?? 'bro';
  const name = COACHES[coach].name;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <CoachArt coach={coach} mood="hyped" physique="buff" outfit={choice?.coach_outfit} band={choice?.coach_band} variant="full" size={FIGURE} />
        <View style={styles.flex}>
          <Text variant="caption" color="primary" style={styles.bold}>
            {name}
          </Text>
          <Text>{pickLine(coach, 'hyped', Number(day.replaceAll('-', '')))}</Text>
        </View>
      </View>

      {reward ? (
        <View style={styles.reward} accessible accessibilityLabel={`Earned ${reward.coins} coins and ${reward.xp} XP. ${synced ? 'Added to your wallet' : 'Syncing'}`}>
          <Icon name={{ ios: 'bitcoinsign.circle.fill', android: 'paid' }} size={22} color="primary" />
          <Text variant="subheading" style={styles.flex}>
            {rewardLabel(reward)}
          </Text>
          <Text variant="caption">{synced ? 'Added' : 'Syncing…'}</Text>
        </View>
      ) : (
        <Text variant="caption">
          {session.activeSeconds < MIN_REWARD_SECONDS
            ? 'Workouts of 5 active minutes or more earn coins and XP.'
            : 'You hit today’s 3 rewarded workouts. This one still counts for your streak.'}
        </Text>
      )}

      {levelUp && (
        <Animated.View entering={ZoomIn.springify()} style={styles.levelUp} accessibilityRole="alert" accessibilityLabel={`Level up! You reached level ${levelUp}`}>
          <Icon name={{ ios: 'star.circle.fill', android: 'stars' }} size={28} color="onPrimary" />
          <Text variant="heading" color="onPrimary">
            Level {levelUp}!
          </Text>
        </Animated.View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
  bold: { fontWeight: '700' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  levelUp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
});
