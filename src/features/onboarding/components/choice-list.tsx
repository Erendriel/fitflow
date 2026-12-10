import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/shared/components';
import { colors, minTouch, radius, spacing } from '@/shared/theme';

export type Choice<T> = { value: T; label: string; description?: string };

type Props<T> = {
  options: readonly Choice<T>[];
  isSelected: (value: T) => boolean;
  onSelect: (value: T) => void;
  multiple?: boolean;
};

/** Full-width option rows: radio behaviour by default, checkboxes with `multiple`. */
export function ChoiceList<T extends string>({ options, isSelected, onSelect, multiple = false }: Props<T>) {
  return (
    <View style={styles.list} accessibilityRole={multiple ? undefined : 'radiogroup'}>
      {options.map((o) => {
        const selected = isSelected(o.value);
        return (
          <Pressable
            key={o.value}
            accessibilityRole={multiple ? 'checkbox' : 'radio'}
            accessibilityState={multiple ? { checked: selected } : { selected }}
            accessibilityLabel={o.label}
            accessibilityHint={o.description}
            onPress={() => {
              void Haptics.selectionAsync();
              onSelect(o.value);
            }}
            style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}>
            <View style={styles.copy}>
              <Text variant="subheading">{o.label}</Text>
              {o.description && <Text variant="caption">{o.description}</Text>}
            </View>
            <View style={[styles.mark, multiple && styles.square, selected && styles.markOn]}>
              {selected && <Icon name={{ ios: 'checkmark', android: 'check' }} size={14} color="onPrimary" />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const MARK = spacing.xl;

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    minHeight: minTouch + spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.surfaceRaised },
  pressed: { opacity: 0.7 },
  copy: { flex: 1, gap: spacing.xs / 2 },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  square: { borderRadius: radius.sm / 2 },
  markOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
