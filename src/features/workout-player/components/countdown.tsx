import { StyleSheet } from 'react-native';

import { ProgressRing, Text } from '@/shared/components';
import { type } from '@/shared/theme';

import { formatClock, spokenClock } from '../services/summary';

export type CountdownProps = {
  remainingMs: number;
  totalMs: number;
  /** What is counting down, for screen readers: "Rest", "Plank". */
  label: string;
  size: number;
  urgent?: boolean;
};

/**
 * Big ring + mm:ss. Not a live region: screen readers hear the time when they focus it,
 * and step changes are announced by the player instead of every tick.
 */
export function Countdown({ remainingMs, totalMs, label, size, urgent = false }: CountdownProps) {
  return (
    <ProgressRing
      progress={totalMs > 0 ? remainingMs / totalMs : 0}
      size={size}
      strokeWidth={size / 18}
      color={urgent ? 'primary' : 'secondary'}
      accessibilityLabel={`${label}: ${spokenClock(remainingMs)} remaining`}>
      <Text style={styles.time} color={urgent ? 'primary' : 'text'} allowFontScaling={false}>
        {formatClock(remainingMs)}
      </Text>
    </ProgressRing>
  );
}

const styles = StyleSheet.create({
  // Fixed size: the digits must fit inside the ring at any text scale (the ring's label carries the value).
  time: {
    ...type.stat,
    fontSize: type.display.fontSize * 2,
    lineHeight: type.display.lineHeight * 2,
  },
});
