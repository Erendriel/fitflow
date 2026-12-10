import { recommend, type PlanCandidate, type Recommendation } from '@/features/recommendation/services/recommend';

import type { OnboardingValues, Preferences } from '../schemas';

export type PlanLike = Omit<PlanCandidate, 'sessionsPerWeek' | 'avgMinutes'> & {
  sessions_per_week: number;
  sessions: { est_minutes: number }[];
};

export type CompletionDeps<P extends PlanLike> = {
  saveProfile: (p: { name: string; age: number }) => Promise<void>;
  saveCoach: (coach: OnboardingValues['coach']) => Promise<void>;
  listPlans: () => Promise<P[]>;
  assignPlan: (planId: string) => Promise<void>;
  /** Saves preferences with onboarded_at, the flag the auth gate reads. */
  savePreferences: (prefs: Preferences, onboardedAt: Date) => Promise<void>;
};

export const toCandidate = (p: PlanLike): PlanCandidate => ({
  id: p.id,
  name: p.name,
  goal: p.goal,
  level: p.level,
  sessionsPerWeek: p.sessions_per_week,
  location: p.location,
  equipment: p.equipment,
  avgMinutes: p.sessions.length ? p.sessions.reduce((s, x) => s + x.est_minutes, 0) / p.sessions.length : 0,
});

/**
 * Every step is an idempotent write and the engine is deterministic, so the whole flow is
 * safe to retry after any failure. onboarded_at is written last: if anything before it fails,
 * the user is still "not onboarded" on relaunch and never lands in the app without a plan.
 */
export async function completeOnboarding<P extends PlanLike>(
  values: OnboardingValues,
  deps: CompletionDeps<P>,
  now = new Date(),
): Promise<{ plan: P; recommendation: Recommendation }> {
  const { name, age, coach, ...prefs } = values;
  await deps.saveProfile({ name, age });
  await deps.saveCoach(coach);
  const plans = await deps.listPlans();
  const recommendation = recommend(prefs, plans.map(toCandidate));
  await deps.assignPlan(recommendation.planId);
  await deps.savePreferences(prefs, now);
  const plan = plans.find((p) => p.id === recommendation.planId)!; // recommend only returns ids from `plans`
  return { plan, recommendation };
}
