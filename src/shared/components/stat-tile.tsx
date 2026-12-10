import { StyleSheet, View } from 'react-native';

import { spacing } from '@/shared/theme';

import { cardStyle } from './card';
import { Icon, type IconName } from './icon';
import { Text } from './text';

export type StatTileProps = {
  label: string;
  value: string | number;
  unit?: string;
  icon?: IconName;
};

export function StatTile({ label, value, unit, icon }: StatTileProps) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ''}`}>
      <View style={styles.header}>
        {icon && <Icon name={icon} size={16} color="textMuted" />}
        <Text variant="caption">{label}</Text>
      </View>
      <View style={styles.valueRow}>
        <Text variant="stat">{value}</Text>
        {unit && <Text variant="caption">{unit}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { ...cardStyle, flex: 1, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
});
