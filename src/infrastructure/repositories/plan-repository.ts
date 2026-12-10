import { z } from 'zod';

import { equipmentSchema, goalSchema, levelSchema, locationSchema } from '@/features/onboarding/schemas';
import { readThrough, type CacheDb } from '@/infrastructure/db/cache';
import { supabase } from '@/infrastructure/supabase/client';

// Rows keep the database's snake_case: readThrough re-validates cached JSON with the same
// schema, so schemas here must not transform.

const sessionSummarySchema = z.object({
  id: z.string(),
  position: z.number().int(),
  name: z.string(),
  est_minutes: z.number().int(),
  exercises: z.array(z.object({ id: z.string() })),
});

const planSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  goal: goalSchema,
  level: levelSchema,
  weeks: z.number().int(),
  sessions_per_week: z.number().int(),
  location: locationSchema,
  equipment: z.array(equipmentSchema),
  sessions: z.array(sessionSummarySchema),
});

const activePlanSchema = z
  .object({ assignment_id: z.string(), started_on: z.string(), plan: planSchema })
  .nullable();

const planSessionSchema = z.object({
  id: z.string(),
  plan_id: z.string(),
  position: z.number().int(),
  name: z.string(),
  est_minutes: z.number().int(),
  exercises: z.array(
    z.object({
      id: z.string(),
      position: z.number().int(),
      sets: z.number().int(),
      reps: z.number().int().nullable(),
      seconds: z.number().int().nullable(),
      rest_seconds: z.number().int(),
      exercise: z.object({ id: z.string(), name: z.string(), image_url: z.string().nullable() }),
    }),
  ),
});

export type Plan = z.infer<typeof planSchema>;
export type PlanSessionSummary = z.infer<typeof sessionSummarySchema>;
export type ActivePlan = NonNullable<z.infer<typeof activePlanSchema>>;
export type PlanSession = z.infer<typeof planSessionSchema>;

const PLAN_COLUMNS =
  'id, name, description, goal, level, weeks, sessions_per_week, location, equipment, sessions:plan_sessions(id, position, name, est_minutes, exercises:plan_session_exercises(id))';

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
const sortSessions = <T extends { sessions: { position: number }[] }>(plan: T): T => ({
  ...plan,
  sessions: [...plan.sessions].sort(byPosition),
});

export const planRepository = {
  /** The whole catalog, ordered by id (stable for the recommendation tie-break and the UI). */
  async listPlans(db: CacheDb) {
    const { data } = await readThrough(db, 'plans', z.array(planSchema), async () => {
      const { data, error } = await supabase.from('workout_plans').select(PLAN_COLUMNS).order('id');
      if (error) throw error;
      return data.map(sortSessions);
    });
    return data;
  },

  /** The user's current plan with its sessions, or null when none is assigned. Works offline. */
  async getActivePlan(db: CacheDb, userId: string) {
    const { data } = await readThrough(db, `active-plan.${userId}`, activePlanSchema, async () => {
      const { data, error } = await supabase
        .from('plan_assignments')
        .select(`id, started_on, plan:workout_plans(${PLAN_COLUMNS})`)
        .eq('user_id', userId)
        .is('ended_on', null)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { assignment_id: data.id, started_on: data.started_on, plan: data.plan && sortSessions(data.plan) };
    });
    return data;
  },

  async getPlanSession(db: CacheDb, id: string) {
    const { data } = await readThrough(db, `plan-session.${id}`, planSessionSchema, async () => {
      const { data, error } = await supabase
        .from('plan_sessions')
        .select(
          'id, plan_id, position, name, est_minutes, exercises:plan_session_exercises(id, position, sets, reps, seconds, rest_seconds, exercise:exercises(id, name, image_url))',
        )
        .eq('id', id)
        .single();
      if (error) throw error;
      return { ...data, exercises: [...data.exercises].sort(byPosition) };
    });
    return data;
  },

  /** Ends the current assignment and starts this one atomically; re-assigning the active plan is a no-op. */
  async assignPlan(planId: string) {
    const { error } = await supabase.rpc('assign_plan', { p_plan_id: planId });
    if (error) throw error;
  },

  /** Completed workout sessions started at or after `since` (the start of the week). */
  async completedSince(userId: string, since: Date) {
    const { data, error } = await supabase
      .from('workout_sessions')
      .select('id, plan_session_id')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .gte('started_at', since.toISOString());
    if (error) throw error;
    return z.array(z.object({ id: z.string(), plan_session_id: z.string().nullable() })).parse(data);
  },
};
