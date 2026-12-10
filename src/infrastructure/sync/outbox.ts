export type OutboxChange = {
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
  entity: string;
  entity_id: string;
  op: 'upsert' | 'delete';
  payload: string;
  created_at: string;
};

/** Call inside the same transaction as the local write, so the change can't be lost. */
export function enqueue(db: OutboxDb, change: Omit<OutboxChange, 'createdAt'>) {
  return db.runAsync(
    'INSERT INTO outbox (entity, entity_id, op, payload, created_at) VALUES (?, ?, ?, ?, ?)',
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
export async function flushOutbox(db: OutboxDb, push: (c: OutboxChange) => Promise<void>) {
  const rows = await db.getAllAsync<OutboxRow>('SELECT * FROM outbox ORDER BY id');
  let sent = 0;
  for (const row of rows) {
    try {
      await push({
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
