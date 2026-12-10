/**
 * Achievement unlocks against a real Supabase. Needs SUPABASE_URL and SUPABASE_ANON_KEY; skipped without them.
 */
import { createClient } from '@supabase/supabase-js';

import type { AchievementCode } from '@/features/progress/services/achievements';

import type { Database } from '../supabase/database.types';
import { createAchievementsRepository } from './achievements-repository';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const describeIfDb = url && key ? describe : describe.skip;

function newClient() {
  const mem = new Map<string, string>();
  return createClient<Database>(url!, key!, {
    auth: {
      autoRefreshToken: false,
      storage: {
        getItem: async (k) => mem.get(k) ?? null,
        setItem: async (k, v) => void mem.set(k, v),
        removeItem: async (k) => void mem.delete(k),
      },
    },
  });
}

async function signedIn() {
  const client = newClient();
  const email = `it-ach-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const { data, error } = await client.auth.signUp({ email, password: 'correct-horse-1' });
  if (error) throw error;
  return { client, userId: data.user!.id, repo: createAchievementsRepository(client) };
}

const at = (iso: string) => new Date(iso).getTime();

describeIfDb('achievementsRepository', () => {
  jest.setTimeout(20_000);

  test('upserting the same unlocks again keeps one row each and the first date', async () => {
    const { repo } = await signedIn();
    await repo.upsertUnlocked([{ code: 'first_step', unlockedAt: '2026-12-01T12:00:00.000Z' }]);
    await repo.upsertUnlocked([
      { code: 'first_step', unlockedAt: '2026-12-05T12:00:00.000Z' }, // retried / recomputed
      { code: 'consistency', unlockedAt: '2026-12-03T12:00:00.000Z' },
    ]);
    const rows = await repo.list();
    expect(rows.map((r) => [r.code, at(r.unlockedAt)])).toEqual([
      ['first_step', at('2026-12-01T12:00:00.000Z')],
      ['consistency', at('2026-12-03T12:00:00.000Z')],
    ]);
  });

  test("users only see their own unlocks and can't write another user's", async () => {
    const a = await signedIn();
    const b = await signedIn();
    await a.repo.upsertUnlocked([{ code: 'dedicated', unlockedAt: '2026-12-01T12:00:00.000Z' }]);
    expect(await b.repo.list()).toEqual([]);

    const forged = await b.client
      .from('user_achievements')
      .insert({ user_id: a.userId, code: 'first_step', unlocked_at: '2026-12-01T12:00:00.000Z' });
    expect(forged.error).not.toBeNull();
    expect((await a.repo.list()).map((r) => r.code)).toEqual(['dedicated']);
  });

  test('an unknown code is rejected by the database', async () => {
    const { repo } = await signedIn();
    await expect(repo.upsertUnlocked([{ code: 'nope' as AchievementCode, unlockedAt: '2026-12-01T12:00:00.000Z' }])).rejects.toMatchObject({
      code: '23514', // check_violation
    });
  });
});
