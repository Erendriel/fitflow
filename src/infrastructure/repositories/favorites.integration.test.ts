/**
 * Runs against a real Supabase (local: `npx supabase start`). Needs SUPABASE_URL and SUPABASE_ANON_KEY; skipped when they are missing.
 * Uses its own client with in-memory storage: the app client depends on native secure storage.
 */
import { createClient } from '@supabase/supabase-js';

import { exerciseListSchema } from '@/features/exercises/schemas';

import type { CacheDb } from '../db/cache';
import type { Database } from '../supabase/database.types';
import { createFavoritesRepository } from './favorites-repository';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const describeIfDb = url && key ? describe : describe.skip;

function newClient() {
  const mem = new Map<string, string>();
  return createClient<Database>(url!, key!, {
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
}

function memoryDb(): CacheDb {
  const rows = new Map<string, { json: string; fetched_at: string }>();
  return {
    async runAsync(_sql, k, json, fetchedAt) {
      rows.set(String(k), { json: String(json), fetched_at: String(fetchedAt) });
    },
    async getFirstAsync<T>(_sql: string, k: string | number | null) {
      return (rows.get(String(k)) ?? null) as T | null;
    },
  };
}

async function signedInUser() {
  const client = newClient();
  const email = `it-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const { data, error } = await client.auth.signUp({ email, password: 'correct-horse-1' });
  if (error) throw error;
  return { client, userId: data.user!.id, repo: createFavoritesRepository(client) };
}

const BURPEE = 'e0000000-0000-4000-8000-000000000001';
const MOUNTAIN_CLIMBERS = 'e0000000-0000-4000-8000-000000000002';

describeIfDb('exercises and favorites against Supabase', () => {
  jest.setTimeout(20_000);

  test('the seeded catalog matches the app schema', async () => {
    const { client } = await signedInUser();
    const { data, error } = await client.from('exercises').select('*');
    expect(error).toBeNull();
    const parsed = exerciseListSchema.parse(data);
    expect(parsed.length).toBeGreaterThanOrEqual(40);
  });

  test('add, idempotent add, list and remove', async () => {
    const { repo, userId } = await signedInUser();
    const db = memoryDb();

    await repo.add(BURPEE);
    await repo.add(BURPEE); // double tap: no duplicate-key error
    await repo.add(MOUNTAIN_CLIMBERS);
    expect((await repo.list(db, userId)).data.sort()).toEqual([BURPEE, MOUNTAIN_CLIMBERS].sort());

    await repo.remove(BURPEE);
    await repo.remove(BURPEE); // already gone: still fine
    expect((await repo.list(db, userId)).data).toEqual([MOUNTAIN_CLIMBERS]);
  });

  test("a user cannot see or delete another user's favorites", async () => {
    const a = await signedInUser();
    const b = await signedInUser();
    await a.repo.add(BURPEE);

    expect((await b.repo.list(memoryDb(), a.userId)).data).toEqual([]); // RLS hides the rows
    await b.repo.remove(BURPEE);
    expect((await a.repo.list(memoryDb(), a.userId)).data).toEqual([BURPEE]);
  });

  test('a user cannot insert a favorite for someone else', async () => {
    const a = await signedInUser();
    const b = await signedInUser();
    const { error } = await b.client.from('user_favorites').insert({ user_id: a.userId, exercise_id: BURPEE });
    expect(error).not.toBeNull();
  });
});
