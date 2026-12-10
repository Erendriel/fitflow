import { StyleSheet, View } from 'react-native';

import { Chip } from '@/shared/components';
import { spacing } from '@/shared/theme';

export type WorkoutsSegment = 'plan' | 'library';

type Props = { value: WorkoutsSegment; onChange: (value: WorkoutsSegment) => void };

// @expo/ui's universal Picker only offers menu/wheel styles; a native segmented control would need
// separate SwiftUI and Compose trees, so this uses the shared Chip until a universal one exists.
export function WorkoutsSegments({ value, onChange }: Props) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      <Chip accessibilityRole="tab" label="My plan" selected={value === 'plan'} onPress={() => onChange('plan')} />
      <Chip accessibilityRole="tab" label="Library" selected={value === 'library'} onPress={() => onChange('library')} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.sm } });
