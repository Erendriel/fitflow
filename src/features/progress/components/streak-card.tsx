import { StyleSheet, View } from 'react-native';

import { Card, Icon, Text } from '@/shared/components';
import { colors, spacing } from '@/shared/theme';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

export function StreakCard({ current, longest }: { current: number; longest: number }) {
  return (
    <Card
      style={styles.card}
      accessible
      accessibilityLabel={`Current streak ${days(current)}. Longest streak ${days(longest)}.`}>
      <View style={styles.main}>
        <Icon name={{ ios: 'flame.fill', android: 'local_fire_department' }} size={28} color={current ? 'primary' : 'textMuted'} />
        <View>
          <Text variant="caption">Current streak</Text>
          <Text variant="stat">{days(current)}</Text>
        </View>
      </View>
      <View style={styles.divider} />
      <View>
        <Text variant="caption">Longest</Text>
        <Text variant="stat" color="textMuted">
          {longest}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  divider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.border },
});
