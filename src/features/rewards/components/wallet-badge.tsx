import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { levelFromXp } from '@/features/retention';
import { useWallet } from '@/features/retention/hooks/use-economy';
import { Icon, Text } from '@/shared/components';
import { colors, hitSlop, minTouch, radius, spacing } from '@/shared/theme';

import { COIN_ICON } from './icons';

/** Coins pill plus level chip for headers. Tapping opens the shop. Shows cached numbers offline. */
export function WalletBadge() {
  const wallet = useWallet();
  const coins = wallet.data?.coins;
  const level = wallet.data ? levelFromXp(wallet.data.xp).level : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={coins == null ? 'Shop' : `${coins} coins, level ${level}`}
      accessibilityHint="Opens the shop"
      hitSlop={hitSlop}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push('/shop');
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.pill}>
        <Icon name={COIN_ICON} size={16} color="primary" />
        <Text variant="label" style={styles.number}>
          {coins ?? '–'}
        </Text>
      </View>
      {level != null && (
        <View style={styles.level}>
          <Text variant="caption" color="onPrimary" style={styles.levelText}>
            Lv {level}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  pressed: { opacity: 0.7 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceRaised,
  },
  number: { fontVariant: ['tabular-nums'] },
  level: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs / 2, borderRadius: radius.full, backgroundColor: colors.primary },
  levelText: { fontWeight: '600' },
});
