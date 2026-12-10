import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import type { Preferences } from '@/features/onboarding/schemas';
import { toCandidate } from '@/features/onboarding/services/complete-onboarding';
import { recommend } from '@/features/recommendation/services/recommend';
import { useUserId } from '@/features/workouts/hooks/use-plans';
import { planRepository } from '@/infrastructure/repositories/plan-repository';
import { preferencesRepository } from '@/infrastructure/repositories/preferences-repository';
import { profileRepository } from '@/infrastructure/repositories/profile-repository';

export const profileKeys = {
  profile: (userId: string) => ['profile', userId] as const,
  preferences: (userId: string) => ['preferences', userId] as const,
};

export function useProfile() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({ queryKey: profileKeys.profile(userId), queryFn: () => profileRepository.get(db, userId), enabled: !!userId });
}

export function usePreferences() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({ queryKey: profileKeys.preferences(userId), queryFn: () => preferencesRepository.get(db, userId), enabled: !!userId });
}

export function useSaveProfile() {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async ({ name, age, prefs }: { name: string; age: number; prefs: Preferences }) => {
      await profileRepository.update(userId, { name, age });
      await preferencesRepository.save(userId, prefs);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: profileKeys.profile(userId) }),
        queryClient.invalidateQueries({ queryKey: profileKeys.preferences(userId) }),
      ]),
  });
}

/** Runs the engine against the given preferences; the caller decides whether to switch. */
export function useRecommendFor() {
  const db = useSQLiteContext();
  return useMutation({
    mutationFn: async (prefs: Preferences) => {
      const plans = await planRepository.listPlans(db);
      const recommendation = recommend(prefs, plans.map(toCandidate));
      return { recommendation, plan: plans.find((p) => p.id === recommendation.planId)! };
    },
  });
}
