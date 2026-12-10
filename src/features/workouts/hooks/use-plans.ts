import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { startOfIsoWeekDay, toLocalDay } from '@/core/dates';
import { sessionRepository } from '@/infrastructure/repositories/session-repository';
import { sessionsQueryKey } from '@/infrastructure/sync/session-sync';

import { useSession } from '@/features/auth/session-provider';
import { planRepository } from '@/infrastructure/repositories/plan-repository';

export const planKeys = {
  all: ['plans'] as const,
  active: (userId: string) => ['plans', 'active', userId] as const,
  session: (id: string) => ['plans', 'session', id] as const,
};

/**
 * The signed-in user's id, or '' for the moment between sign-out and the route guard
 * unmounting the screen. Queries keyed on it are disabled while it is empty.
 */
export function useUserId() {
  return useSession().session?.user.id ?? '';
}

export function useActivePlan() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({
    queryKey: planKeys.active(userId),
    queryFn: () => planRepository.getActivePlan(db, userId),
    enabled: !!userId,
  });
}

export function usePlans() {
  const db = useSQLiteContext();
  return useQuery({ queryKey: planKeys.all, queryFn: () => planRepository.listPlans(db) });
}

export function usePlanSession(id: string) {
  const db = useSQLiteContext();
  return useQuery({ queryKey: planKeys.session(id), queryFn: () => planRepository.getPlanSession(db, id) });
}

/**
 * Completed workouts since Monday, from the sessions stored on this phone (works offline and
 * includes workouts not synced yet). Shares the cache key the player invalidates after a save.
 */
export function useWeekSessions() {
  const db = useSQLiteContext();
  const userId = useUserId();
  return useQuery({
    queryKey: sessionsQueryKey(userId),
    queryFn: () => sessionRepository.list(db, userId),
    enabled: !!userId,
    select: (sessions) => {
      const monday = startOfIsoWeekDay(toLocalDay(new Date()));
      // YYYY-MM-DD keys compare correctly as strings.
      const week = sessions.filter((x) => x.status === 'completed' && toLocalDay(x.startedAt) >= monday);
      return {
        count: week.length,
        planSessionIds: new Set(week.flatMap((x) => (x.planSessionId ? [x.planSessionId] : []))),
      };
    },
  });
}

export function useAssignPlan() {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: planRepository.assignPlan,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: planKeys.active(userId) }),
  });
}
