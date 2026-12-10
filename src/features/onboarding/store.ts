import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { steps, type Draft } from './schemas';

type DraftState = {
  stepIndex: number;
  draft: Draft;
  update: (patch: Draft) => void;
  goTo: (index: number) => void;
  reset: () => void;
};

const initial = { stepIndex: 0, draft: { equipment: [] } satisfies Draft };

/** Onboarding answers survive an app kill; cleared once the plan is assigned. */
export const useOnboardingDraft = create<DraftState>()(
  persist(
    (set) => ({
      ...initial,
      update: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
      goTo: (index) => set({ stepIndex: Math.min(Math.max(index, 0), steps.length - 1) }),
      reset: () => set(initial),
    }),
    {
      name: 'onboarding-draft',
      // Sync API: the store hydrates before the first render, so a resumed draft never flashes step 1.
      storage: createJSONStorage(() => ({
        getItem: (k) => Storage.getItemSync(k),
        setItem: (k, v) => Storage.setItemSync(k, v),
        removeItem: (k) => void Storage.removeItemSync(k),
      })),
      partialize: ({ stepIndex, draft }) => ({ stepIndex, draft }),
    },
  ),
);
