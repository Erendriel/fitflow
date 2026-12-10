import { enqueue, flushOutbox, type OutboxDb } from './outbox';

// Minimal in-memory stand-in for the outbox table.
function fakeDb() {
  let nextId = 1;
  const rows: any[] = [];
  const db: OutboxDb = {
    async runAsync(sql, ...p) {
      if (sql.startsWith('INSERT')) {
        rows.push({ id: nextId++, user_id: p[0], entity: p[1], entity_id: p[2], op: p[3], payload: p[4], created_at: p[5], attempts: 0 });
      } else if (sql.startsWith('DELETE')) {
        rows.splice(rows.findIndex((r) => r.id === p[0]), 1);
      } else if (sql.startsWith('UPDATE')) {
        const r = rows.find((x) => x.id === p[1]);
        r.attempts++;
        r.last_error = p[0];
      }
    },
    async getAllAsync<T>(_sql: string, userId: string | number | null) {
      return rows.filter((r) => r.user_id === userId) as T[];
    },
  };
  return { db, rows };
}

test('sends in order and removes sent changes', async () => {
  const { db, rows } = fakeDb();
  await enqueue(db, { userId: 'u1', entity: 'meal_logs', entityId: 'a', op: 'upsert', payload: { n: 1 } });
  await enqueue(db, { userId: 'u1', entity: 'meal_logs', entityId: 'b', op: 'upsert', payload: { n: 2 } });
  const seen: string[] = [];
  const sent = await flushOutbox(db, 'u1', async (c) => void seen.push(c.entityId));
  expect(sent).toBe(2);
  expect(seen).toEqual(['a', 'b']);
  expect(rows).toHaveLength(0);
});

test('stops at the first failure and keeps the rest queued', async () => {
  const { db, rows } = fakeDb();
  await enqueue(db, { userId: 'u1', entity: 'meal_logs', entityId: 'a', op: 'upsert', payload: {} });
  await enqueue(db, { userId: 'u1', entity: 'meal_logs', entityId: 'b', op: 'upsert', payload: {} });
  const push = jest.fn().mockRejectedValueOnce(new Error('offline'));
  expect(await flushOutbox(db, 'u1', push)).toBe(0);
  expect(push).toHaveBeenCalledTimes(1);
  expect(rows.map((r) => [r.entity_id, r.attempts])).toEqual([['a', 1], ['b', 0]]);
});

test("never pushes another account's queued changes", async () => {
  const { db, rows } = fakeDb();
  await enqueue(db, { userId: 'previous-user', entity: 'workout_session', entityId: 'x', op: 'upsert', payload: {} });
  await enqueue(db, { userId: 'u1', entity: 'workout_session', entityId: 'mine', op: 'upsert', payload: {} });
  const seen: string[] = [];
  await flushOutbox(db, 'u1', async (c) => void seen.push(c.entityId));
  expect(seen).toEqual(['mine']);
  expect(rows.map((r) => r.user_id)).toEqual(['previous-user']); // kept for when they sign back in
});
