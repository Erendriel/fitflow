import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import type { CoachId } from '@/features/retention';
import { Text } from '@/shared/components';
import { colors, minTouch, radius, spacing } from '@/shared/theme';

import { COACHES } from '../coaches';
import { CoachArt } from './coach-art';

export type CoachPickerProps = {
  value: CoachId | null;
  onChange: (coach: CoachId) => void;
};

const OPTIONS: CoachId[] = ['bro', 'sis'];
const AVATAR = 120;

/** Two large radio cards to choose a coach. Controlled. */
export function CoachPicker({ value, onChange }: CoachPickerProps) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {OPTIONS.map((coach) => {
        const selected = value === coach;
        const { name, tagline } = COACHES[coach];
        return (
          <Pressable
            key={coach}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={name}
            accessibilityHint={tagline}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(coach);
            }}
            style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <CoachArt coach={coach} mood="happy" variant="bust" size={AVATAR} />
            </View>
            <Text variant="subheading">{name}</Text>
            <Text variant="caption" style={styles.tagline}>
              {tagline}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  card: {
    flex: 1,
    minHeight: minTouch,
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.surfaceRaised },
  pressed: { opacity: 0.7 },
  tagline: { textAlign: 'center' },
});
