import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { completeOnboarding } from '@/features/onboarding/services/complete-onboarding';
import type { CacheDb } from '@/infrastructure/db/cache';
import type { Database } from '@/infrastructure/supabase/database.types';

import { planRepository } from './plan-repository';
import { preferencesRepository } from './preferences-repository';
import { profileRepository } from './profile-repository';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const describeIfDb = url && key ? describe : describe.skip;

// The repositories import the app's singleton client (React Native env); swap in a Node client.
let mockClient: SupabaseClient<Database>;
jest.mock('@/infrastructure/supabase/client', () => ({
  get supabase() {
    return mockClient;
  },
}));
jest.mock('expo-sqlite/kv-store', () => {
  const kv = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemAsync: async (k: string) => kv.get(k) ?? null,
      setItemAsync: async (k: string, v: string) => void kv.set(k, v),
    },
  };
});

function memoryDb(): CacheDb {
  const rows = new Map<string, { json: string; fetched_at: string }>();
  return {
    runAsync: async (_sql, k, json, at) =>
      void rows.set(String(k), { json: String(json), fetched_at: String(at) }),
    getFirstAsync: async <T>(_sql: string, k: string | number | null) =>
      (rows.get(String(k)) ?? null) as T | null,
  };
}

async function signedInUser() {
  const mem = new Map<string, string>();
  mockClient = createClient<Database>(url!, key!, {
    auth: {
      persistSession: true,
      autoRefreshToken: false,
      storage: {
        getItem: async (k) => mem.get(k) ?? null,
        setItem: async (k, v) => void mem.set(k, v),
        removeItem: async (k) => void mem.delete(k),
      },
    },
  });
  const email = `it-plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const { data, error } = await mockClient.auth.signUp({ email, password: 'correct-horse-1' });
  if (error) throw error;
  return data.user!.id;
}

const values = {
  name: 'Plan Tester',
  age: 31,
  goal: 'build_muscle',
  level: 'intermediate',
  daysPerWeek: 4,
  sessionMinutes: 30,
  location: 'home',
  equipment: ['dumbbells'],
  coach: 'sis',
} as const;

describeIfDb('plans against Supabase', () => {
  jest.setTimeout(20_000);

  test('onboarding completion assigns one plan, is retry-safe, and marks the user onboarded', async () => {
    const userId = await signedInUser();
    const db = memoryDb();
    const deps = {
      saveProfile: (p: { name: string; age: number }) => profileRepository.update(userId, p),
      saveCoach: async () => {}, // the coach column is covered by the economy tests
      listPlans: () => planRepository.listPlans(db),
      assignPlan: planRepository.assignPlan,
      savePreferences: (p: Parameters<typeof preferencesRepository.save>[1], at: Date) =>
        preferencesRepository.save(userId, p, at),
    };

    expect(await profileRepository.isOnboarded(userId)).toBe(false);
    const first = await completeOnboarding({ ...values, equipment: [...values.equipment], trainingDays: [1, 2, 4, 5] }, deps);
    const again = await completeOnboarding({ ...values, equipment: [...values.equipment], trainingDays: [1, 2, 4, 5] }, deps); // double tap / retry

    expect(again.recommendation.planId).toBe(first.recommendation.planId);
    expect(first.plan.name).toBe('Dumbbell Strength at Home');
    const { data: assignments } = await mockClient.from('plan_assignments').select('plan_id, ended_on');
    expect(assignments).toEqual([{ plan_id: first.plan.id, ended_on: null }]);
    expect(await profileRepository.isOnboarded(userId)).toBe(true);
    expect(await profileRepository.get(db, userId)).toEqual({ name: 'Plan Tester', age: 31 });
    expect(await preferencesRepository.get(db, userId)).toMatchObject({
      goal: 'build_muscle',
      daysPerWeek: 4,
    });
  });

  test('active plan loads with ordered sessions, serves from cache offline, and switches plans', async () => {
    const userId = await signedInUser();
    const db = memoryDb();
    expect(await planRepository.getActivePlan(db, userId)).toBeNull();

    const plans = await planRepository.listPlans(db);
    expect(plans).toHaveLength(10);
    await planRepository.assignPlan(plans[0].id);
    await planRepository.assignPlan(plans[1].id);

    const active = await planRepository.getActivePlan(db, userId);
    expect(active?.plan.id).toBe(plans[1].id);
    expect(active?.plan.sessions.map((s) => s.position)).toEqual([1, 2, 3]);
    const { data: history } = await mockClient.from('plan_assignments').select('ended_on');
    expect(history?.filter((h) => h.ended_on === null)).toHaveLength(1);

    const session = await planRepository.getPlanSession(db, active!.plan.sessions[0].id);
    expect(session.exercises.length).toBeGreaterThan(0);
    expect(session.exercises.map((e) => e.position)).toEqual(
      [...session.exercises.map((e) => e.position)].sort((a, b) => a - b),
    );
    expect(session.exercises[0].exercise.name).toEqual(expect.any(String));

    // Offline: every request fails, the cached copy is served.
    await mockClient.auth.signOut();
    jest.spyOn(mockClient, 'from').mockImplementation(() => {
      throw new Error('offline');
    });
    expect((await planRepository.getActivePlan(db, userId))?.plan.id).toBe(plans[1].id);
  });
});
