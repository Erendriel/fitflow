/**
 * Session upload against a real Supabase. Needs SUPABASE_URL and SUPABASE_ANON_KEY; skipped without them.
 */
import { createClient } from '@supabase/supabase-js';

import type { SessionRecord } from '@/features/workout-player/services/session-record';
import { childId } from '@/features/workout-player/services/session-record';

import type { Database } from '../supabase/database.types';
import type { OutboxChange } from '../sync/outbox';
import { pushSession, SESSION_ENTITY } from './session-push';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const describeIfDb = url && key ? describe : describe.skip;

// Seeded catalog ids (supabase/seed.sql).
const EXERCISE_A = 'e0000000-0000-4000-8000-000000000001';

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

async function signedInClient() {
  const client = newClient();
  const email = `it-session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  const { data, error } = await client.auth.signUp({ email, password: 'correct-horse-1' });
  if (error) throw error;
  return { client, userId: data.user!.id };
}

function change(userId: string, id: string): OutboxChange {
  const record: SessionRecord = {
    id,
    userId,
    planSessionId: null,
    name: 'Test workout',
    status: 'completed',
    startedAt: '2026-12-10T07:00:00.000Z',
    endedAt: '2026-12-10T07:30:00.000Z',
    activeSeconds: 1500,
    exercises: [
      { id: childId(id, 1), exerciseId: EXERCISE_A, position: 1, setsDone: 3, repsDone: 30, secondsDone: null, skipped: false },
    ],
  };
  return { userId, entity: SESSION_ENTITY, entityId: id, op: 'upsert', payload: record, createdAt: record.endedAt };
}

describeIfDb('pushSession', () => {
  jest.setTimeout(20_000);

  test('replaying the same session leaves exactly one row (idempotent)', async () => {
    const { client, userId } = await signedInClient();
    const id = crypto.randomUUID();
    await pushSession(client, change(userId, id));
    await pushSession(client, change(userId, id)); // lost response, retried

    const sessions = await client.from('workout_sessions').select('id, user_id, active_seconds').eq('id', id);
    expect(sessions.data).toEqual([{ id, user_id: userId, active_seconds: 1500 }]);
    const exercises = await client.from('session_exercises').select('position, sets_done').eq('session_id', id);
    expect(exercises.data).toEqual([{ position: 1, sets_done: 3 }]);
  });

  test("another user's session id cannot be overwritten or read", async () => {
    const a = await signedInClient();
    const b = await signedInClient();
    const id = crypto.randomUUID();
    await pushSession(a.client, change(a.userId, id));

    // B replays A's id (only possible by tampering: ids are random UUIDs). Whether RLS rejects
    // it or it is ignored as a duplicate, the row must never move to B.
    await pushSession(b.client, change(b.userId, id)).catch(() => undefined);
    const seenByB = await b.client.from('workout_sessions').select('id').eq('id', id);
    expect(seenByB.data).toEqual([]);
    const ownerSeenByA = await a.client.from('workout_sessions').select('user_id').eq('id', id).single();
    expect(ownerSeenByA.data?.user_id).toBe(a.userId);
  });
});
