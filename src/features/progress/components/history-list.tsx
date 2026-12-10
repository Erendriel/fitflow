import { StyleSheet, View } from 'react-native';

import type { StoredSession } from '@/infrastructure/repositories/session-repository';
import { Badge, Text } from '@/shared/components';
import { cardStyle } from '@/shared/components/card';
import { colors, spacing } from '@/shared/theme';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export const formatDuration = (seconds: number) => (seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min`);

export function HistoryList({ sessions }: { sessions: readonly StoredSession[] }) {
  return (
    <View style={styles.list}>
      {sessions.map((s, i) => {
        const cancelled = s.status === 'cancelled';
        return (
          <View
            key={s.id}
            accessible
            accessibilityLabel={`${s.name}, ${formatDate(s.startedAt)}, ${formatDuration(s.activeSeconds)}${cancelled ? ', cancelled' : ''}`}
            style={[styles.row, i > 0 && styles.separator]}>
            <View style={styles.copy}>
              <Text variant="label" color={cancelled ? 'textMuted' : 'text'} numberOfLines={1}>
                {s.name}
              </Text>
              <Text variant="caption">
                {formatDate(s.startedAt)} · {formatDuration(s.activeSeconds)}
              </Text>
            </View>
            <Badge label={cancelled ? 'Cancelled' : 'Completed'} tone={cancelled ? 'neutral' : 'success'} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { ...cardStyle, paddingVertical: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  copy: { flex: 1, gap: spacing.xs / 2 },
});
