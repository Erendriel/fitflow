import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createPlayer, transition, type PlayerEvent, type PlayerState } from './services/session-machine';
import type { PrescribedExercise } from './services/steps';

export type SessionIds = {
  sessionId: string;
  planSessionId: string | null;
  name: string;
  userId: string;
  estMinutes: number | null;
};

export type ActiveSession = SessionIds & { player: PlayerState };

type PlayerStore = {
  active: ActiveSession | null;
  begin: (ids: SessionIds, exercises: PrescribedExercise[]) => void;
  /** Applies an event through the state machine. Invalid events leave the state untouched. */
  dispatch: (event: PlayerEvent) => boolean;
  clear: () => void;
};

/**
 * The workout in progress. Persisted on every change, so an app kill resumes it exactly:
 * the player only stores timestamps, so time keeps counting correctly while the app is dead.
 */
export const usePlayerStore = create<PlayerStore>()(
  persist(
    (set, get) => ({
      active: null,
      begin: (ids, exercises) => set({ active: { ...ids, player: createPlayer(exercises) } }),
      dispatch: (event) => {
        const active = get().active;
        if (!active) return false;
        const result = transition(active.player, event);
        if (!result.ok) {
          if (__DEV__) console.warn(`[player] ${result.reason}`);
          return false;
        }
        set({ active: { ...active, player: result.state } });
        return true;
      },
      clear: () => set({ active: null }),
    }),
    {
      name: 'workout-player',
      version: 1,
      // Sync API: hydrated before the first render, so a resumed workout never flashes the overview.
      storage: createJSONStorage(() => ({
        getItem: (k) => Storage.getItemSync(k),
        setItem: (k, v) => Storage.setItemSync(k, v),
        removeItem: (k) => void Storage.removeItemSync(k),
      })),
      partialize: ({ active }) => ({ active }),
    },
  ),
);

export type LaunchDecision = 'start' | 'resume' | 'conflict';

/** What opening the player for `sessionId` should do, given the persisted session. */
export function launchDecision(active: ActiveSession | null, sessionId: string, userId: string): LaunchDecision {
  // Another account's leftover session is never resumed into this one.
  if (!active || active.userId !== userId) return 'start';
  return active.sessionId === sessionId ? 'resume' : 'conflict';
}
