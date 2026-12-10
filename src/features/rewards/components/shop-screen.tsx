import { useNetworkState } from 'expo-network';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { CoachArt } from '@/features/coach';
import { labels } from '@/features/onboarding/schemas';
import { MAX_SHIELDS } from '@/features/retention';
import { useCoachState } from '@/features/retention/hooks/use-coach-state';
import { useCoachChoice, useSetCoach, useShop, useWallet } from '@/features/retention/hooks/use-economy';
import { usePlans } from '@/features/workouts/hooks/use-plans';
import type { CoachChoice, ShopItem } from '@/infrastructure/repositories/economy-repository';
import { Card, EmptyState, ErrorState, Icon, SectionHeader, Skeleton, Text } from '@/shared/components';
import { Screen } from '@/shared/layouts';
import { radius, spacing } from '@/shared/theme';

import { useBuy } from '../hooks/use-buy';
import { bandFromCode, buyState, outfitFromCode, rewardErrorCopy, shopSections, type ShopSectionKey } from '../services/shop';
import { LOCK_ICON, OFFLINE_ICON, SHIELD_ICON } from './icons';
import { LevelBar } from './level-bar';
import { ShopItemCard } from './shop-item-card';

const PREVIEW = 72;
// CoachArt takes rig ids ('boxer'); profiles store shop codes ('outfit-boxer'), hence outfitFromCode.

/** Coins, level and the catalog: shields, coach outfits, sweatbands and programs. */
export function ShopScreen() {
  const shop = useShop();
  const wallet = useWallet();

  if (shop.isPending || wallet.isPending) {
    return (
      <Screen edges={[]} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Skeleton height={104} radius={radius.md} />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={148} radius={radius.md} />
        ))}
      </Screen>
    );
  }
  if (shop.isError || wallet.isError) {
    return (
      <Screen edges={[]} scroll={false}>
        <ErrorState
          message="We couldn't load the shop."
          onRetry={() => void Promise.all([shop.refetch(), wallet.refetch()])}
        />
      </Screen>
    );
  }
  return <ShopContent items={shop.data.items} owned={shop.data.owned} coins={wallet.data.coins} xp={wallet.data.xp} />;
}

type ContentProps = { items: ShopItem[]; owned: string[]; coins: number; xp: number };

function ShopContent({ items, owned, coins, xp }: ContentProps) {
  const choice = useCoachChoice().data;
  const shieldsHeld = useCoachState().data?.streak.shieldsHeld ?? 0;
  const plans = usePlans().data;
  const setCoach = useSetCoach();
  const { buy, pendingId } = useBuy();
  const offline = useNetworkState().isInternetReachable === false;
  const [justBought, setJustBought] = useState<string | null>(null);
  const sections = shopSections(items);

  const equip = (patch: Partial<CoachChoice>) =>
    setCoach.mutate(patch, {
      onError: (e) => {
        const copy = rewardErrorCopy(e);
        Alert.alert(copy.title, copy.message);
      },
    });

  const card = (section: ShopSectionKey, item: ShopItem) => {
    const coach = choice?.coach ?? 'bro';
    const common = {
      item,
      state: buyState(item, owned, coins, shieldsHeld),
      offline,
      buying: pendingId === item.id,
      celebrate: justBought === item.id,
      onBuy: () => buy(item, { onBought: () => setJustBought(item.id) }),
    };
    switch (section) {
      case 'shields':
        return (
          <ShopItemCard
            {...common}
            caption="Protects your streak for one missed week. Used automatically."
            preview={<PreviewIcon name={SHIELD_ICON} />}
          />
        );
      case 'outfits':
        return (
          <ShopItemCard
            {...common}
            equipped={choice?.coach_outfit === item.code}
            onEquip={() => equip({ coach_outfit: item.code })}
            preview={
              <CoachArt
                variant="full"
                coach={coach}
                mood="happy"
                outfit={outfitFromCode(item.code)}
                band={bandFromCode(choice?.coach_band)}
                size={PREVIEW}
              />
            }
          />
        );
      case 'bands':
        return (
          <ShopItemCard
            {...common}
            equipped={choice?.coach_band === item.code}
            onEquip={() => equip({ coach_band: item.code })}
            preview={
              <CoachArt
                variant="bust"
                coach={coach}
                mood="happy"
                outfit={outfitFromCode(choice?.coach_outfit)}
                band={bandFromCode(item.code)}
                size={PREVIEW}
              />
            }
          />
        );
      case 'programs': {
        const plan = plans?.find((p) => p.id === item.plan_id);
        return (
          <ShopItemCard
            {...common}
            title={plan?.name}
            caption={plan && `${labels.level[plan.level]} · ${plan.sessions_per_week}× a week · ${plan.weeks} weeks`}
            preview={<PreviewIcon name={LOCK_ICON} />}
          />
        );
      }
    }
  };

  return (
    <Screen edges={[]} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <Card style={styles.balance} accessible accessibilityLabel={`Balance: ${coins} coins`}>
        <Text variant="caption">Balance</Text>
        <Text variant="stat">{coins} coins</Text>
        <LevelBar xp={xp} />
      </Card>
      {offline && (
        <Card style={styles.offline} accessibilityRole="alert">
          <Icon name={OFFLINE_ICON} size={20} color="textMuted" />
          <Text variant="caption" style={styles.flex}>
            {"You're offline. Purchases need a connection."}
          </Text>
        </Card>
      )}
      {sections.length === 0 ? (
        <EmptyState title="The shop is empty" message="New items are on the way. Keep training to stack coins." />
      ) : (
        sections.map((section) => (
          <View key={section.key} style={styles.section}>
            <SectionHeader title={section.title} />
            {section.key === 'shields' && (
              <Text variant="caption">
                {shieldsHeld} of {MAX_SHIELDS} held
              </Text>
            )}
            {section.items.map((item) => (
              <View key={item.id}>{card(section.key, item)}</View>
            ))}
          </View>
        ))
      )}
    </Screen>
  );
}

function PreviewIcon({ name }: { name: typeof SHIELD_ICON }) {
  return (
    <View style={styles.iconPreview}>
      <Icon name={name} size={32} color="primary" />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  balance: { gap: spacing.sm },
  offline: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  section: { gap: spacing.md },
  iconPreview: { width: PREVIEW, height: PREVIEW, alignItems: 'center', justifyContent: 'center' },
});
