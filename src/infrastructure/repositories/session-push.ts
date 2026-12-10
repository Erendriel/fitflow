import type { SupabaseClient } from '@supabase/supabase-js';

import type { SessionRecord } from '@/features/workout-player/services/session-record';
import type { Database } from '@/infrastructure/supabase/database.types';
import type { OutboxChange } from '@/infrastructure/sync/outbox';

// Kept free of the app's Supabase client and native modules so it can run in Node tests.

export const SESSION_ENTITY = 'workout_session';

/**
 * Uploads one queued session. Upserts on the client-generated ids, so replaying it after a
 * lost response changes nothing. Takes the client so integration tests can pass their own.
 */
export async function pushSession(client: SupabaseClient<Database>, change: OutboxChange): Promise<void> {
  if (change.entity !== SESSION_ENTITY) throw new Error(`Unknown outbox entity ${change.entity}`);
  const s = change.payload as SessionRecord;
  const { error } = await client.from('workout_sessions').upsert(
    {
      id: s.id,
      plan_session_id: s.planSessionId,
      status: s.status,
      started_at: s.startedAt,
      ended_at: s.endedAt,
      active_seconds: s.activeSeconds,
    },
    { onConflict: 'id', ignoreDuplicates: true },
  );
  if (error) throw error;
  if (s.exercises.length === 0) return;
  const { error: exError } = await client.from('session_exercises').upsert(
    s.exercises.map((e) => ({
      id: e.id,
      session_id: s.id,
      exercise_id: e.exerciseId,
      position: e.position,
      sets_done: e.setsDone,
      reps_done: e.repsDone,
      seconds_done: e.secondsDone,
      skipped: e.skipped,
    })),
    { onConflict: 'id', ignoreDuplicates: true },
  );
  if (exError) throw exError;
}
