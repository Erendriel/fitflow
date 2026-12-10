import { View } from 'react-native';

import { Button } from './button';
import { stateStyles as styles } from './empty-state';
import { Icon } from './icon';
import { Text } from './text';

export type ErrorStateProps = {
  title?: string;
  message?: string;
  onRetry?: () => void;
};

export function ErrorState({ title = 'Something went wrong', message, onRetry }: ErrorStateProps) {
  return (
    <View style={styles.container} accessibilityRole="alert">
      <View style={styles.iconWrap}>
        <Icon name={{ ios: 'exclamationmark.triangle', android: 'warning' }} size={28} color="error" />
      </View>
      <View style={styles.copy}>
        <Text variant="heading" style={styles.center}>
          {title}
        </Text>
        {message && (
          <Text color="textMuted" style={styles.center}>
            {message}
          </Text>
        )}
      </View>
      {onRetry && <Button title="Try again" onPress={onRetry} variant="secondary" />}
    </View>
  );
}
