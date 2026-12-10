import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { onboardedQueryKey } from '@/features/auth/hooks/use-auth-gate';
import { economyKeys } from '@/features/retention/hooks/use-economy';
import { planKeys, useUserId } from '@/features/workouts/hooks/use-plans';
import { economyRepository } from '@/infrastructure/repositories/economy-repository';
import { planRepository } from '@/infrastructure/repositories/plan-repository';
import { preferencesRepository } from '@/infrastructure/repositories/preferences-repository';
import { profileRepository } from '@/infrastructure/repositories/profile-repository';

import type { OnboardingValues } from '../schemas';
import { completeOnboarding } from '../services/complete-onboarding';
import { useOnboardingDraft } from '../store';

// The "Building your plan" moment stays on screen at least this long, so it reads as a step, not a flicker.
const MIN_BUILD_MS = 1200;

export function useCompleteOnboarding() {
  const db = useSQLiteContext();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const resetDraft = useOnboardingDraft((s) => s.reset);

  const mutation = useMutation({
    mutationFn: async (values: OnboardingValues) => {
      const [result] = await Promise.all([
        completeOnboarding(values, {
          saveProfile: (p) => profileRepository.update(userId, p),
          saveCoach: (coach) => economyRepository.setCoach(userId, { coach }),
          listPlans: () => planRepository.listPlans(db),
          assignPlan: planRepository.assignPlan,
          savePreferences: (prefs, at) => preferencesRepository.save(userId, prefs, at),
        }),
        new Promise((resolve) => setTimeout(resolve, MIN_BUILD_MS)),
      ]);
      return result;
    },
    onSuccess: async () => {
      await profileRepository.markOnboarded(userId);
      resetDraft();
      void queryClient.invalidateQueries({ queryKey: planKeys.active(userId) });
      void queryClient.invalidateQueries({ queryKey: economyKeys.coach(userId) });
    },
  });

  /** Flip the auth gate: the root stack swaps (onboarding) for (app). */
  const enterApp = () => queryClient.setQueryData(onboardedQueryKey(userId), true);

  return { ...mutation, enterApp };
}
