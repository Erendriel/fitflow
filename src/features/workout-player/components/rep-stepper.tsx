import * as Haptics from 'expo-haptics';
import { StyleSheet, View } from 'react-native';

import { IconButton, Text } from '@/shared/components';
import { spacing, type } from '@/shared/theme';

export type RepStepperProps = { value: number; target: number; onChange: (value: number) => void };

const MAX_REPS = 999;

/** Reps actually done in this set; starts at the target. */
export function RepStepper({ value, target, onChange }: RepStepperProps) {
  const change = (delta: number) => {
    const next = Math.min(MAX_REPS, Math.max(0, value + delta));
    if (next === value) return;
    void Haptics.selectionAsync();
    onChange(next);
  };
  return (
    <View style={styles.row}>
      <IconButton
        icon={{ ios: 'minus', android: 'remove' }}
        accessibilityLabel="One rep less"
        onPress={() => change(-1)}
      />
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Reps done"
        accessibilityValue={{ text: `${value} of ${target} target reps` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => change(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={styles.value}>
        <Text style={styles.number}>{value}</Text>
        <Text variant="caption">{value === target ? 'target reps' : `target ${target}`}</Text>
      </View>
      <IconButton icon={{ ios: 'plus', android: 'add' }} accessibilityLabel="One rep more" onPress={() => change(1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  value: { alignItems: 'center', minWidth: spacing.xxxl * 2 },
  number: { ...type.stat, fontSize: type.display.fontSize * 1.5, lineHeight: type.display.lineHeight * 1.5 },
});
