import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/shared/components';
import { colors, hitSlop, minTouch, radius, spacing, type } from '@/shared/theme';

export type SearchFieldProps = { value: string; onChangeText: (text: string) => void };

export function SearchField({ value, onChangeText }: SearchFieldProps) {
  return (
    <View style={styles.field}>
      <Icon name={{ ios: 'magnifyingglass', android: 'search' }} size={18} color="textMuted" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel="Search exercises"
        placeholder="Search name or muscle"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        style={styles.input}
      />
      {value !== '' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={() => onChangeText('')}
          hitSlop={hitSlop}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
          <Icon name={{ ios: 'xmark.circle.fill', android: 'cancel' }} size={18} color="textMuted" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  input: { ...type.body, flex: 1, paddingVertical: spacing.sm, paddingRight: spacing.md },
  clear: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
