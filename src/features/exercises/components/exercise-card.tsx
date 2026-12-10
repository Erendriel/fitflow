import { StyleSheet, View } from 'react-native';

import { Badge, Card, Icon, Text } from '@/shared/components';
import { radius, spacing } from '@/shared/theme';

import type { Exercise } from '../schemas';
import { categoryLabels, difficultyLabels, formatEquipment, formatTarget } from '../services/labels';
import { heartFillIcon } from './category-icons';
import { ExerciseImage } from './exercise-image';

export type ExerciseCardProps = {
  exercise: Exercise;
  favorite: boolean;
  onPress: () => void;
};

const THUMB = 88;

export function ExerciseCard({ exercise, favorite, onPress }: ExerciseCardProps) {
  const category = categoryLabels[exercise.category];
  const difficulty = difficultyLabels[exercise.difficulty];
  const target = formatTarget(exercise);
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={[exercise.name, category, difficulty, target, favorite && 'Favorite'].filter(Boolean).join(', ')}
      accessibilityHint="Opens exercise details"
      style={styles.card}>
      <ExerciseImage exercise={exercise} iconSize={28} style={styles.thumb} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text variant="subheading" numberOfLines={2} style={styles.title}>
            {exercise.name}
          </Text>
          {favorite && <Icon name={heartFillIcon} size={16} color="primary" />}
        </View>
        <Text variant="caption" numberOfLines={1}>
          {category} · {formatEquipment(exercise)}
        </Text>
        <View style={styles.metaRow}>
          <Badge label={difficulty} />
          <Text variant="caption" color="text" style={styles.target}>
            {target}
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.sm },
  body: { flex: 1, gap: spacing.xs, paddingRight: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  target: { fontVariant: ['tabular-nums'] },
});
