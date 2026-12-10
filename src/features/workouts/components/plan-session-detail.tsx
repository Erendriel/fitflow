import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { newId } from '@/core/id';
import type { PlanSession } from '@/infrastructure/repositories/plan-repository';
import { Button, EmptyState, ErrorState, Icon, Skeleton, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, minTouch, radius, spacing } from '@/shared/theme';

import { usePlanSession } from '../hooks/use-plans';
import { formatDuration, prescription } from '../services/format';

export function PlanSessionDetail({ id }: { id: string }) {
  const session = usePlanSession(id);
  const insets = useSafeAreaInsets();

  if (session.isPending) {
    return (
      <Screen edges={[]}>
        <Skeleton height={34} width="70%" />
        <Skeleton height={18} width="40%" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={64} radius={radius.md} />
        ))}
      </Screen>
    );
  }
  if (session.isError) {
    return (
      <Screen edges={[]} scroll={false}>
        <ErrorState message="We couldn't load this workout." onRetry={() => void session.refetch()} />
      </Screen>
    );
  }

  const s = session.data;
  // A new client UUID per start: the player saves the session idempotently under it.
  const start = () =>
    router.push({ pathname: '/player/[sessionId]', params: { sessionId: newId(), planSessionId: s.id } });

  return (
    <View style={styles.fill}>
      <Screen edges={[]} contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <Text variant="caption">Day {s.position}</Text>
          <Text variant="title" accessibilityRole="header">
            {s.name}
          </Text>
          <Text color="textMuted">
            About {s.est_minutes} min · {s.exercises.length} exercises
          </Text>
        </View>
        {s.exercises.length ? (
          <View style={styles.list}>
            {s.exercises.map((e) => (
              <ExerciseRow key={e.id} item={e} />
            ))}
          </View>
        ) : (
          <EmptyState title="No exercises yet" message="This session is still being put together." />
        )}
      </Screen>
      {s.exercises.length > 0 && (
        <View style={[styles.footer, { bottom: insets.bottom + spacing.lg }]}>
          <Button title="Start workout" size="lg" icon={{ ios: 'play.fill', android: 'play_arrow' }} onPress={start} />
        </View>
      )}
    </View>
  );
}

function ExerciseRow({ item }: { item: PlanSession['exercises'][number] }) {
  const detail = `${prescription(item)} · Rest ${formatDuration(item.rest_seconds)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.exercise.name}, ${detail}`}
      accessibilityHint="Opens exercise details"
      onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: item.exercise.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text variant="label" color="textMuted" style={styles.index}>
        {item.position}
      </Text>
      <View style={styles.flex}>
        <Text variant="subheading">{item.exercise.name}</Text>
        <Text variant="caption">{detail}</Text>
      </View>
      <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} color="textMuted" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  content: { gap: spacing.xl, paddingBottom: spacing.xxxl * 2 }, // room for the floating Start button
  head: { gap: spacing.xs },
  list: { gap: spacing.xs },
  row: {
    minHeight: minTouch + spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pressed: { opacity: 0.6 },
  index: { width: spacing.xl, textAlign: 'center' },
  flex: { flex: 1, gap: spacing.xs / 2 },
  footer: { position: 'absolute', left: spacing.lg, right: spacing.lg },
});
