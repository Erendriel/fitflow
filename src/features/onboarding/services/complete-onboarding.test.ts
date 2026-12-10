import { P, seedPlans } from '@/features/recommendation/services/__fixtures__/seed-plans';

import type { OnboardingValues } from '../schemas';
import { completeOnboarding, toCandidate, type PlanLike } from './complete-onboarding';

const plans: PlanLike[] = seedPlans.map(({ sessionsPerWeek, avgMinutes, ...p }) => ({
  ...p,
  sessions_per_week: sessionsPerWeek,
  sessions: [{ est_minutes: avgMinutes }],
}));

const values: OnboardingValues = {
  name: 'Ana',
  age: 30,
  goal: 'build_muscle',
  level: 'intermediate',
  daysPerWeek: 4,
  trainingDays: [1, 2, 4, 5],
  coach: 'sis',
  sessionMinutes: 30,
  location: 'home',
  equipment: ['dumbbells'],
};

function fakeDeps(failAssignOnce = false) {
  const calls: string[] = [];
  let failed = false;
  return {
    calls,
    deps: {
      saveProfile: async () => void calls.push('profile'),
      saveCoach: async (coach: string) => void calls.push(`coach:${coach}`),
      listPlans: async () => (calls.push('plans'), plans),
      assignPlan: async (id: string) => {
        if (failAssignOnce && !failed) {
          failed = true;
          throw new Error('network');
        }
        calls.push(`assign:${id}`);
      },
      savePreferences: async () => void calls.push('preferences'),
    },
  };
}

test('saves profile, assigns the recommended plan, then marks onboarded last', async () => {
  const { deps, calls } = fakeDeps();
  const r = await completeOnboarding(values, deps);
  expect(r.recommendation).toMatchObject({ planId: P.dumbbellHome, reason: 'exact' });
  expect(r.plan.id).toBe(P.dumbbellHome);
  expect(calls).toEqual(['profile', 'coach:sis', 'plans', `assign:${P.dumbbellHome}`, 'preferences']);
});

test('a failure before the end never marks onboarded, and a retry assigns the same plan', async () => {
  const { deps, calls } = fakeDeps(true);
  await expect(completeOnboarding(values, deps)).rejects.toThrow('network');
  expect(calls).not.toContain('preferences');
  await completeOnboarding(values, deps);
  expect(calls.filter((c) => c.startsWith('assign'))).toEqual([`assign:${P.dumbbellHome}`]);
  expect(calls.at(-1)).toBe('preferences');
});

test('toCandidate averages session minutes', () => {
  const c = toCandidate({ ...plans[0], sessions: [{ est_minutes: 20 }, { est_minutes: 15 }, { est_minutes: 20 }] });
  expect(c.avgMinutes).toBeCloseTo(55 / 3);
  expect(toCandidate({ ...plans[0], sessions: [] }).avgMinutes).toBe(0);
});
