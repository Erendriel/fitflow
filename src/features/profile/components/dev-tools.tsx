import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { CoachArt, COACHES } from '@/features/coach';
import { sendTestReminder } from '@/features/notifications';
import { pickLine } from '@/features/retention';
import { useCoachChoice } from '@/features/retention/hooks/use-economy';
import { MOOD_PREVIEWS, useMoodPreview } from '@/features/retention/mood-preview';
import { Button, Card, Chip, SectionHeader, Text } from '@/shared/components';
import { spacing } from '@/shared/theme';

/** Development builds only (render behind __DEV__): preview every coach state and send a test reminder. */
export function DevTools() {
  const { preview, setPreview } = useMoodPreview();
  const coach = useCoachChoice().data?.coach ?? 'bro';
  const [sending, setSending] = useState(false);

  const sendTest = async () => {
    setSending(true);
    try {
      const mood = preview?.mood ?? 'grumpy';
      const ok = await sendTestReminder(COACHES[coach].name, pickLine(coach, mood, Date.now()));
      Alert.alert(
        ok ? 'Sent' : 'Notifications are off',
        ok
          ? 'Lock the phone or leave the app: it arrives in 10 seconds.'
          : 'Allow notifications for this app in Settings.',
      );
    } catch (e) {
      Alert.alert('Could not schedule', e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <SectionHeader title="Developer" />
      <Card style={styles.card}>
        <Text variant="subheading">Coach mood preview</Text>
        <Text variant="caption">Overrides the clock on Home until you pick Live or restart the app.</Text>
        <View style={styles.chips}>
          <Chip label="Live" selected={!preview} onPress={() => setPreview(null)} accessibilityRole="radio" />
          {MOOD_PREVIEWS.map((p) => (
            <Chip
              key={p.mood}
              label={p.mood}
              selected={preview?.mood === p.mood}
              onPress={() => setPreview(p)}
              accessibilityRole="radio"
            />
          ))}
        </View>
        <View style={styles.previews}>
          <CoachArt coach={coach} mood={preview?.mood ?? 'happy'} variant="bust" size={PREVIEW} />
          <CoachArt
            coach={coach}
            mood={preview?.mood ?? 'happy'}
            physique={preview ? preview.physique : 'fit'}
            variant="full"
            size={PREVIEW}
          />
        </View>
        <Text variant="caption">Mood portrait · body (physique)</Text>
        <Button title="See it on Home" variant="secondary" onPress={() => router.navigate('/')} />
        <Button
          title="Send test notification (10 s)"
          variant="secondary"
          loading={sending}
          onPress={() => void sendTest()}
        />
      </Card>
    </>
  );
}

const PREVIEW = 140;

const styles = StyleSheet.create({
  previews: { flexDirection: 'row', justifyContent: 'space-around' },
  card: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
