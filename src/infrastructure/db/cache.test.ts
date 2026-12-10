import { z } from 'zod';

import { readThrough, type CacheDb } from './cache';

function fakeDb() {
  const rows = new Map<string, { json: string; fetched_at: string }>();
  const db: CacheDb = {
    async runAsync(_sql, key, json, fetchedAt) {
      rows.set(String(key), { json: String(json), fetched_at: String(fetchedAt) });
    },
    async getFirstAsync<T>(_sql: string, key: string | number | null) {
      return (rows.get(String(key)) ?? null) as T | null;
    },
  };
  return { db, rows };
}

const schema = z.array(z.object({ id: z.string() }));

test('stores fresh data and serves it when the network fails', async () => {
  const { db } = fakeDb();
  const fresh = await readThrough(db, 'k', schema, async () => [{ id: 'a' }]);
  expect(fresh).toMatchObject({ data: [{ id: 'a' }], fromCache: false });

  const offline = await readThrough(db, 'k', schema, async () => {
    throw new Error('offline');
  });
  expect(offline).toMatchObject({ data: [{ id: 'a' }], fromCache: true });
});

test('rethrows when nothing is cached', async () => {
  const { db } = fakeDb();
  await expect(
    readThrough(db, 'k', schema, async () => {
      throw new Error('offline');
    }),
  ).rejects.toThrow('offline');
});

test('invalid server data is not cached and falls back', async () => {
  const { db, rows } = fakeDb();
  await readThrough(db, 'k', schema, async () => [{ id: 'a' }]);
  const r = await readThrough(db, 'k', schema, async () => [{ wrong: 1 }]);
  expect(r).toMatchObject({ data: [{ id: 'a' }], fromCache: true });
  expect(JSON.parse(rows.get('k')!.json)).toEqual([{ id: 'a' }]);
});

test('a stale cache entry that no longer matches the schema counts as missing', async () => {
  const { db, rows } = fakeDb();
  rows.set('k', { json: '[{"old":true}]', fetched_at: '2026-01-01T00:00:00Z' });
  await expect(
    readThrough(db, 'k', schema, async () => {
      throw new Error('offline');
    }),
  ).rejects.toThrow('offline');
});
