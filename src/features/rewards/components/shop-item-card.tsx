import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';

import type { ShopItem } from '@/infrastructure/repositories/economy-repository';
import { Badge, Button, Card, Text } from '@/shared/components';
import { spacing } from '@/shared/theme';

import type { BuyState } from '../services/shop';
import { COIN_ICON } from './icons';

export type ShopItemCardProps = {
  item: ShopItem;
  title?: string;
  caption?: string;
  /** Decorative picture (hidden from screen readers). */
  preview: ReactNode;
  state: BuyState;
  /** Owned cosmetics: equipped right now? undefined = not equippable (programs). */
  equipped?: boolean;
  offline: boolean;
  buying: boolean;
  /** Just bought on this screen: plays the small celebration. */
  celebrate: boolean;
  onBuy: () => void;
  onEquip?: () => void;
};

export function ShopItemCard(p: ShopItemCardProps) {
  const reducedMotion = useReducedMotion();
  const title = p.title ?? p.item.title;
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {p.preview}
        </View>
        <View style={styles.copy}>
          <Text variant="subheading">{title}</Text>
          {p.caption && <Text variant="caption">{p.caption}</Text>}
          {p.celebrate && (
            <Animated.View entering={reducedMotion ? undefined : ZoomIn.springify()} accessibilityLiveRegion="polite">
              <Badge label={p.item.kind === 'streak_shield' ? '+1 shield' : 'Unlocked!'} tone="success" />
            </Animated.View>
          )}
        </View>
      </View>
      <Action {...p} title={title} />
    </Card>
  );
}

function Action({ item, title, state, equipped, offline, buying, onBuy, onEquip }: ShopItemCardProps & { title: string }) {
  if (state.kind === 'owned') {
    if (equipped === undefined || !onEquip) return <Badge label="Owned" tone="success" />;
    if (equipped) return <Badge label="Equipped" tone="primary" />;
    return <Button title="Equip" variant="secondary" onPress={onEquip} accessibilityHint={`Puts ${title} on your coach`} />;
  }
  if (state.kind === 'shield_limit') return <Button title="Max shields held" disabled onPress={onBuy} />;
  if (state.kind === 'short') return <Button title={`Need ${state.missing} more coins`} disabled onPress={onBuy} />;
  return (
    <Button
      title={`Buy for ${item.price}`}
      icon={COIN_ICON}
      loading={buying}
      disabled={offline}
      onPress={onBuy}
      accessibilityHint={offline ? 'Purchases need a connection' : `Spends ${item.price} coins`}
    />
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  copy: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
});
