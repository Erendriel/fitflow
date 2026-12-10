import { enqueue, flushOutbox, type OutboxDb } from './outbox';

// Minimal in-memory stand-in for the outbox table.
function fakeDb() {
  let nextId = 1;
  const rows: any[] = [];
  const db: OutboxDb = {
    async runAsync(sql, ...p) {
      if (sql.startsWith('INSERT')) {
        rows.push({ id: nextId++, entity: p[0], entity_id: p[1], op: p[2], payload: p[3], created_at: p[4], attempts: 0 });
      } else if (sql.startsWith('DELETE')) {
        rows.splice(rows.findIndex((r) => r.id === p[0]), 1);
      } else if (sql.startsWith('UPDATE')) {
        const r = rows.find((x) => x.id === p[1]);
        r.attempts++;
        r.last_error = p[0];
      }
    },
    async getAllAsync<T>() {
      return [...rows] as T[];
    },
  };
  return { db, rows };
}

test('sends in order and removes sent changes', async () => {
  const { db, rows } = fakeDb();
  await enqueue(db, { entity: 'meal_logs', entityId: 'a', op: 'upsert', payload: { n: 1 } });
  await enqueue(db, { entity: 'meal_logs', entityId: 'b', op: 'upsert', payload: { n: 2 } });
  const seen: string[] = [];
  const sent = await flushOutbox(db, async (c) => void seen.push(c.entityId));
  expect(sent).toBe(2);
  expect(seen).toEqual(['a', 'b']);
  expect(rows).toHaveLength(0);
});

test('stops at the first failure and keeps the rest queued', async () => {
  const { db, rows } = fakeDb();
  await enqueue(db, { entity: 'meal_logs', entityId: 'a', op: 'upsert', payload: {} });
  await enqueue(db, { entity: 'meal_logs', entityId: 'b', op: 'upsert', payload: {} });
  const push = jest.fn().mockRejectedValueOnce(new Error('offline'));
  expect(await flushOutbox(db, push)).toBe(0);
  expect(push).toHaveBeenCalledTimes(1);
  expect(rows.map((r) => [r.entity_id, r.attempts])).toEqual([['a', 1], ['b', 0]]);
});
