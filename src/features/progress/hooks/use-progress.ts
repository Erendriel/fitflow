import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';

import { usePreferences } from '@/features/profile/hooks/use-profile';
import { useActivePlan, useUserId } from '@/features/workouts/hooks/use-plans';
import { createAchievementsRepository } from '@/infrastructure/repositories/achievements-repository';
import { sessionRepository } from '@/infrastructure/repositories/session-repository';
import { supabase } from '@/infrastructure/supabase/client';
import { sessionsQueryKey } from '@/infrastructure/sync/session-sync';

import type { Achievement } from '../services/achievements';
import { computeProgress } from '../services/progress';

const achievementsRepository = createAchievementsRepository(supabase);

/** The user's local sessions (synced or not), newest first. The player invalidates this key after a save. */
export function useSessions() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({ queryKey: sessionsQueryKey(userId), queryFn: () => sessionRepository.list(db, userId), enabled: !!userId });
}

/** Weekly target: the active plan's sessions per week, else the onboarding days per week. */
export function useWeeklyTarget() {
  const active = useActivePlan();
  const prefs = usePreferences();
  const target = active.data?.plan.sessions_per_week ?? prefs.data?.daysPerWeek ?? null;
  // A failed plan read falls back to preferences instead of blocking the screen.
  const isPending = (active.isPending && !active.isError) || (target === null && prefs.isPending && !prefs.isError);
  return { target, isPending };
}

export function useProgressStats() {
  const sessions = useSessions();
  const weekly = useWeeklyTarget();
  // Recomputed each render (cheap for a user's history) so "today" never goes stale across midnight.
  const stats = sessions.data ? computeProgress(sessions.data, { now: new Date(), target: weekly.target }) : undefined;
  useMirrorUnlocks(stats?.achievements);
  return {
    stats,
    sessions: sessions.data,
    isPending: sessions.isPending || weekly.isPending,
    isError: sessions.isError,
    refetch: sessions.refetch,
  };
}

/**
 * Mirrors unlocks to the server whenever the unlocked set changes. Fire-and-forget: unlocks are
 * recomputed from local sessions, so a failed push (offline) is simply retried on a later change or launch.
 */
function useMirrorUnlocks(achievements: Achievement[] | undefined) {
  const userId = useUserId();
  const pushed = useRef('');
  const unlocked = achievements?.filter((a) => a.unlocked) ?? [];
  const signature = `${userId}:${unlocked.map((a) => a.code).join(',')}`;

  useEffect(() => {
    if (!userId || !unlocked.length || pushed.current === signature) return;
    pushed.current = signature;
    achievementsRepository
      .upsertUnlocked(unlocked.map((a) => ({ code: a.code, unlockedAt: a.unlockedAt! })))
      .catch((e: unknown) => {
        pushed.current = ''; // the next change of the unlocked set (or a remount) retries
        console.warn('achievement sync failed', e);
      });
    // `unlocked` is derived from `signature`'s inputs; keying on the signature avoids a push per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, userId]);
}
