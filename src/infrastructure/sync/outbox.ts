export type OutboxChange = {
  userId: string;
  entity: string;
  entityId: string;
  op: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
};

// The subset of SQLiteDatabase the outbox needs, so tests can pass a fake.
export type OutboxDb = {
  runAsync(sql: string, ...params: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(sql: string, ...params: (string | number | null)[]): Promise<T[]>;
};

type OutboxRow = {
  id: number;
  user_id: string;
  entity: string;
  entity_id: string;
  op: 'upsert' | 'delete';
  payload: string;
  created_at: string;
};

/** Call inside the same transaction as the local write, so the change can't be lost. */
export function enqueue(db: OutboxDb, change: Omit<OutboxChange, 'createdAt'>) {
  return db.runAsync(
    'INSERT INTO outbox (user_id, entity, entity_id, op, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    change.userId,
    change.entity,
    change.entityId,
    change.op,
    JSON.stringify(change.payload),
    new Date().toISOString(),
  );
}

/**
 * Sends pending changes oldest first. Stops at the first failure so the server
 * always sees changes in the order they were made. Returns how many were sent.
 * `push` must be idempotent (upsert on entityId), so a retry after a lost response is safe.
 */
export async function flushOutbox(db: OutboxDb, userId: string, push: (c: OutboxChange) => Promise<void>) {
  // Only the signed-in user's changes: another account's queue waits for that account.
  const rows = await db.getAllAsync<OutboxRow>('SELECT * FROM outbox WHERE user_id = ? ORDER BY id', userId);
  let sent = 0;
  for (const row of rows) {
    try {
      await push({
        userId: row.user_id,
        entity: row.entity,
        entityId: row.entity_id,
        op: row.op,
        payload: JSON.parse(row.payload),
        createdAt: row.created_at,
      });
    } catch (e) {
      await db.runAsync(
        'UPDATE outbox SET attempts = attempts + 1, last_error = ? WHERE id = ?',
        String(e),
        row.id,
      );
      break;
    }
    await db.runAsync('DELETE FROM outbox WHERE id = ?', row.id);
    sent++;
  }
  return sent;
}
