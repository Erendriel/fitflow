import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { newId } from '@/core/id';
import { useUserId } from '@/features/workouts/hooks/use-plans';
import { economyRepository, type CoachChoice } from '@/infrastructure/repositories/economy-repository';

export const economyKeys = {
  wallet: (userId: string) => ['economy', 'wallet', userId] as const,
  shields: (userId: string) => ['economy', 'shields', userId] as const,
  shop: (userId: string) => ['economy', 'shop', userId] as const,
  coach: (userId: string) => ['economy', 'coach', userId] as const,
  all: (userId: string) => ['economy', userId] as const,
};

export function useWallet() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({
    queryKey: economyKeys.wallet(userId),
    queryFn: () => economyRepository.wallet(db, userId),
    enabled: !!userId,
  });
}

export function useShieldEvents() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({
    queryKey: economyKeys.shields(userId),
    queryFn: () => economyRepository.shieldEvents(db, userId),
    enabled: !!userId,
  });
}

export function useShop() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({
    queryKey: economyKeys.shop(userId),
    queryFn: () => economyRepository.shop(db, userId),
    enabled: !!userId,
  });
}

export function useCoachChoice() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({
    queryKey: economyKeys.coach(userId),
    queryFn: () => economyRepository.coach(db, userId),
    enabled: !!userId,
  });
}

export function useSetCoach() {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: (patch: Partial<CoachChoice>) => economyRepository.setCoach(userId, patch),
    // Optimistic: the coach changes on screen immediately; a failure restores the previous choice.
    onMutate: async (patch) => {
      const key = economyKeys.coach(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<CoachChoice>(key);
      if (previous) queryClient.setQueryData<CoachChoice>(key, { ...previous, ...patch });
      return { previous };
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(economyKeys.coach(userId), ctx.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: economyKeys.coach(userId) }),
  });
}

/** Buying refreshes balance, owned items, shields and (for programs) the plan list. */
export function usePurchase() {
  const queryClient = useQueryClient();
  return useMutation({
    // Fresh request id per purchase; the server ignores a replay of the same id.
    mutationFn: (itemId: string) => economyRepository.purchase(itemId, newId()),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['economy'] }),
        queryClient.invalidateQueries({ queryKey: ['plans'] }),
      ]),
  });
}
