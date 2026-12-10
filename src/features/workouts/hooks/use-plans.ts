import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { useSession } from '@/features/auth/session-provider';
import { planRepository } from '@/infrastructure/repositories/plan-repository';

import { startOfIsoWeek } from '../services/next-workout';

export const planKeys = {
  all: ['plans'] as const,
  active: (userId: string) => ['plans', 'active', userId] as const,
  session: (id: string) => ['plans', 'session', id] as const,
  week: (userId: string, weekStart: string) => ['workout-sessions', 'week', userId, weekStart] as const,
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
  return useQuery({ queryKey: planKeys.active(userId), queryFn: () => planRepository.getActivePlan(db, userId), enabled: !!userId });
}

export function usePlans() {
  const db = useSQLiteContext();
  return useQuery({ queryKey: planKeys.all, queryFn: () => planRepository.listPlans(db) });
}

export function usePlanSession(id: string) {
  const db = useSQLiteContext();
  return useQuery({ queryKey: planKeys.session(id), queryFn: () => planRepository.getPlanSession(db, id) });
}

/** Completed workouts since Monday: drives "next workout" and the weekly target. */
export function useWeekSessions() {
  const userId = useUserId();
  const weekStart = startOfIsoWeek(new Date());
  return useQuery({
    queryKey: planKeys.week(userId, weekStart.toISOString()),
    queryFn: () => planRepository.completedSince(userId, weekStart),
    enabled: !!userId,
    select: (rows) => ({
      count: rows.length,
      planSessionIds: new Set(rows.flatMap((r) => (r.plan_session_id ? [r.plan_session_id] : []))),
    }),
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
