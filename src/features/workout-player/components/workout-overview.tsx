import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { prescription } from '@/features/workouts/services/format';
import { Button, IconButton, Text } from '@/shared/components';
import { colors, spacing } from '@/shared/theme';

import type { PrescribedExercise } from '../services/steps';

export type WorkoutOverviewProps = {
  name: string;
  exercises: PrescribedExercise[];
  estMinutes: number | null;
  onStart: () => void;
  onClose: () => void;
};

/** Not started yet: what is coming, and one big Start. */
export function WorkoutOverview({ name, exercises, estMinutes, onStart, onClose }: WorkoutOverviewProps) {
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={{ ios: 'xmark', android: 'close' }} accessibilityLabel="Close" onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titles}>
          <Text variant="display" accessibilityRole="header">
            {name}
          </Text>
          <Text color="textMuted">
            {exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'}
            {estMinutes ? ` · About ${estMinutes} min` : ''}
          </Text>
        </View>
        <View>
          {exercises.map((e, i) => (
            <View key={i} style={styles.row}>
              <Text variant="label" color="textMuted" style={styles.index}>
                {i + 1}
              </Text>
              <Text variant="subheading" style={styles.flex}>
                {e.name}
              </Text>
              <Text variant="caption">{prescription(e)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          title="Start"
          size="lg"
          icon={{ ios: 'play.fill', android: 'play_arrow' }}
          onPress={onStart}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.lg, alignItems: 'flex-start' },
  content: { padding: spacing.lg, gap: spacing.xl },
  titles: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  index: { width: spacing.xl, textAlign: 'center' },
  flex: { flex: 1 },
  footer: { padding: spacing.lg },
});
