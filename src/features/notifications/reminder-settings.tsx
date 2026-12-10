import { Host, Picker, Switch } from '@expo/ui';
import { Linking, StyleSheet, View } from 'react-native';

import { Button, Card, ErrorState, Skeleton, Text } from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';

import { DEFAULT_REMINDER_SETTINGS } from './scheduler';
import { useReminderPermission, useReminderSettings, useRequestReminderPermission, useSaveReminderSettings } from './settings';

/** Half-hour slots inside the allowed hours (quiet hours 21:00–08:00 can't be picked). */
const TIMES = Array.from({ length: 26 }, (_, i) => {
  const h = 8 + Math.floor(i / 2);
  return `${String(h).padStart(2, '0')}:${i % 2 ? '30' : '00'}`;
});
const timeLabel = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

/** Reminder toggle and time, for Profile. Device-local; the coach's reminders follow these on the next reschedule. */
export function ReminderSettings() {
  const settings = useReminderSettings();
  const permission = useReminderPermission();
  const save = useSaveReminderSettings();
  const request = useRequestReminderPermission();

  if (settings.isPending || permission.isPending) return <Skeleton height={120} radius={radius.md} />;
  if (settings.isError || permission.isError) {
    return (
      <ErrorState
        message="We couldn't load your reminder settings."
        onRetry={() => void Promise.all([settings.refetch(), permission.refetch()])}
      />
    );
  }
  const value = settings.data ?? DEFAULT_REMINDER_SETTINGS;
  const denied = permission.data === 'denied';

  const toggle = (enabled: boolean) => {
    save.mutate({ ...value, enabled });
    if (enabled && permission.data === 'undetermined') request.mutate();
  };

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="subheading">Coach reminders</Text>
          <Text variant="caption">One nudge a day at most, never after a workout or during quiet hours.</Text>
        </View>
        <Host matchContents>
          <Switch value={value.enabled && !denied} disabled={denied} onValueChange={toggle} />
        </Host>
      </View>

      {value.enabled && !denied && (
        <View style={styles.row}>
          <Text style={styles.flex}>Remind me at</Text>
          <Host matchContents>
            <Picker
              selectedValue={value.reminderTime}
              onValueChange={(reminderTime: string) => save.mutate({ ...value, reminderTime })}
              accessibilityLabel="Reminder time">
              {TIMES.map((t) => (
                <Picker.Item key={t} label={timeLabel(t)} value={t} />
              ))}
            </Picker>
          </Host>
        </View>
      )}

      {value.enabled && permission.data === 'undetermined' && (
        <Button title="Allow notifications" variant="secondary" loading={request.isPending} onPress={() => request.mutate()} />
      )}

      {denied && (
        <View style={styles.denied} accessibilityRole="alert">
          <Text variant="caption">
            Notifications are off for FitFlow. Turn them on in Settings, then come back here.
          </Text>
          <Button
            title="Open Settings"
            variant="secondary"
            accessibilityHint="Opens FitFlow in the system Settings app"
            onPress={() => void Linking.openSettings()}
          />
        </View>
      )}

      {save.isError && (
        <Text variant="caption" color="error" accessibilityRole="alert">
          Couldn&apos;t save that change. Try again.
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: spacing.xxxl },
  flex: { flex: 1, gap: spacing.xs },
  denied: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised },
});
