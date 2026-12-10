import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { Card, Icon, Text } from '@/shared/components';
import { spacing } from '@/shared/theme';

import { usePlayerStore } from '../store';

/** Shown when a started workout is still open (e.g. after the app was closed mid-session). */
export function ResumeWorkoutCard() {
  const active = usePlayerStore((s) => s.active);
  const userId = useSession().session?.user.id;
  const status = active?.player.status;
  if (!active || active.userId !== userId || (status !== 'in_progress' && status !== 'paused')) return null;

  const resume = () =>
    router.push({
      pathname: '/player/[sessionId]',
      params: { sessionId: active.sessionId, planSessionId: active.planSessionId ?? '' },
    });

  return (
    <Card
      onPress={resume}
      accessibilityRole="button"
      accessibilityLabel={`Resume ${active.name}`}
      accessibilityHint="Opens the workout where you left off"
      style={styles.card}>
      <Icon name={{ ios: 'play.circle.fill', android: 'play_circle' }} size={32} color="primary" />
      <View style={styles.text}>
        <Text variant="caption">{status === 'paused' ? 'Workout paused' : 'Workout in progress'}</Text>
        <Text variant="subheading" numberOfLines={1}>
          {active.name}
        </Text>
      </View>
      <Text variant="label" color="primary">
        Resume
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: spacing.xs },
});
