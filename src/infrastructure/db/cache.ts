import type { z } from 'zod';

// The subset of SQLiteDatabase the cache needs, so tests can pass a fake.
export type CacheDb = {
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T | null>;
};

export type Cached<T> = { data: T; fromCache: boolean; fetchedAt: string };

/**
 * Network first, cache fallback. The fresh result is validated and stored; when
 * the fetch fails (offline, server down) the last stored copy is returned instead.
 * Throws the original error only when there is no usable cached copy.
 */
export async function readThrough<T>(
  db: CacheDb,
  key: string,
  schema: z.ZodType<T>,
  fetcher: () => Promise<unknown>,
): Promise<Cached<T>> {
  try {
    const data = schema.parse(await fetcher());
    const fetchedAt = new Date().toISOString();
    await db.runAsync(
      'INSERT OR REPLACE INTO cache (key, json, fetched_at) VALUES (?, ?, ?)',
      key,
      JSON.stringify(data),
      fetchedAt,
    );
    return { data, fromCache: false, fetchedAt };
  } catch (error) {
    const row = await db.getFirstAsync<{ json: string; fetched_at: string }>(
      'SELECT json, fetched_at FROM cache WHERE key = ?',
      key,
    );
    const cached = row ? schema.safeParse(JSON.parse(row.json)) : null;
    // A cached copy from an older app version may no longer match the schema: treat as missing.
    if (!row || !cached?.success) throw error;
    return { data: cached.data, fromCache: true, fetchedAt: row.fetched_at };
  }
}
