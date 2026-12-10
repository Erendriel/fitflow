import * as Haptics from 'expo-haptics';
import { Alert } from 'react-native';

import { usePurchase, useWallet } from '@/features/retention/hooks/use-economy';
import type { ShopItem } from '@/infrastructure/repositories/economy-repository';

import { rewardErrorCopy } from '../services/shop';

type BuyOptions = { title?: string; confirmLabel?: string; onBought?: () => void };

/**
 * Confirm → purchase_item → success haptic, or friendly error copy. The confirmation shows the price and
 * the balance after buying. `pendingId` is the item being bought, for per-row spinners.
 */
export function useBuy() {
  const wallet = useWallet();
  const purchase = usePurchase();

  const buy = (item: ShopItem, { title, confirmLabel, onBought }: BuyOptions = {}) => {
    const coins = wallet.data?.coins ?? 0;
    Alert.alert(
      title ?? `Buy ${item.title}?`,
      `${item.price} coins. You'll have ${coins - item.price} coins left.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: confirmLabel ?? `Buy for ${item.price}`,
          onPress: () =>
            purchase.mutate(item.id, {
              onSuccess: () => {
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                onBought?.();
              },
              onError: (e) => {
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                const copy = rewardErrorCopy(e);
                Alert.alert(copy.title, copy.message);
              },
            }),
        },
      ],
    );
  };

  return { buy, pendingId: purchase.isPending ? purchase.variables : undefined };
}
