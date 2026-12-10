import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/shared/components';
import { colors, minTouch, radius, spacing } from '@/shared/theme';

import { toggleTrainingDay } from '../schemas';

const DAYS = [
  [1, 'Mon', 'Monday'],
  [2, 'Tue', 'Tuesday'],
  [3, 'Wed', 'Wednesday'],
  [4, 'Thu', 'Thursday'],
  [5, 'Fri', 'Friday'],
  [6, 'Sat', 'Saturday'],
  [7, 'Sun', 'Sunday'],
] as const;

export const trainingDaysCopy = {
  title: 'Which days will you train?',
  subtitle: 'Your coach plans around them and rests with you on the others.',
};

/** Short weekday names for a list of ISO weekdays, e.g. "Mon, Wed, Fri". */
export const formatTrainingDays = (days: readonly number[]) =>
  DAYS.filter(([d]) => days.includes(d))
    .map(([, short]) => short)
    .join(', ');

type Props = {
  /** Picked ISO weekdays (1 = Monday). */
  value: readonly number[];
  /** How many days must be picked (the weekly goal). */
  count: number;
  onChange: (days: number[]) => void;
};

/** Mon..Sun toggles; exactly `count` can be picked. Shared by onboarding and edit profile. */
export function WeekdayPicker({ value, count, onChange }: Props) {
  const full = value.length >= count;
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {DAYS.map(([day, short, long]) => {
          const selected = value.includes(day);
          const blocked = full && !selected;
          return (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityLabel={long}
              accessibilityState={{ checked: selected, disabled: blocked }}
              accessibilityHint={blocked ? 'Unpick another day first' : undefined}
              onPress={() => {
                if (blocked) {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                  return;
                }
                void Haptics.selectionAsync();
                onChange(toggleTrainingDay(value, day, count));
              }}
              style={({ pressed }) => [styles.tile, selected && styles.selected, blocked && styles.blocked, pressed && styles.pressed]}>
              <Text variant="label" color={selected ? 'onPrimary' : 'text'}>
                {short}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text variant="caption" accessibilityLiveRegion="polite">
        {value.length} of {count} {count === 1 ? 'day' : 'days'} picked
        {full ? '' : `. Pick ${count - value.length} more.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.xs },
  tile: {
    flex: 1,
    minWidth: minTouch,
    minHeight: minTouch + spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  blocked: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
