import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, ErrorState, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { colors, spacing } from '@/shared/theme';

type Props = { error: Error | null; onRetry: () => void; onBack: () => void };

/** Shown while the plan is being built, or when building it failed. */
export function BuildingPlan({ error, onRetry, onBack }: Props) {
  if (error) {
    return (
      <Screen scroll={false} edges={['top', 'bottom']} contentContainerStyle={styles.center}>
        <ErrorState
          title="We couldn't build your plan"
          message="Your answers are saved. Check your connection and try again."
          onRetry={onRetry}
        />
        <Button variant="ghost" title="Change my answers" onPress={onBack} />
      </Screen>
    );
  }
  return (
    <Screen scroll={false} edges={['top', 'bottom']} contentContainerStyle={styles.center}>
      <View style={styles.copy} accessible accessibilityLiveRegion="polite" accessibilityLabel="Building your plan">
        <ActivityIndicator color={colors.primary} size="large" />
        <Text variant="title" style={styles.text}>
          Building your plan
        </Text>
        <Text color="textMuted" style={styles.text}>
          Matching your goal, level and equipment.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center' },
  copy: { alignItems: 'center', gap: spacing.md },
  text: { textAlign: 'center' },
});
