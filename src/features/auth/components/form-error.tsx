import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/shared/components';
import { colors, radius, spacing } from '@/shared/theme';

/** Form-level error (e.g. wrong password), announced to screen readers. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.box} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Icon name={{ ios: 'exclamationmark.circle.fill', android: 'error' }} size={18} color="error" />
      <Text style={styles.text} color="error">
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.error,
    backgroundColor: colors.surface,
  },
  text: { flex: 1 },
});
