import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/shared/components';
import { colors, minTouch, radius, spacing } from '@/shared/theme';

type Props = {
  options: readonly number[];
  value: number | undefined;
  onChange: (value: number) => void;
  unit?: string;
  /** Spoken label for one option, e.g. "3 days a week". */
  describe: (value: number) => string;
};

/** A row of equal tiles for small numeric choices (days, minutes). */
export function NumberPicker({ options, value, onChange, unit, describe }: Props) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((n) => {
        const selected = n === value;
        return (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={describe(n)}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(n);
            }}
            style={({ pressed }) => [styles.tile, selected && styles.selected, pressed && styles.pressed]}>
            <Text variant="stat" color={selected ? 'onPrimary' : 'text'}>
              {n}
            </Text>
            {unit && (
              <Text variant="caption" color={selected ? 'onPrimary' : 'textMuted'}>
                {unit}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  tile: {
    flex: 1,
    minWidth: minTouch,
    minHeight: minTouch + spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { opacity: 0.7 },
});
