import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import type { SessionRecord } from '@/features/workout-player/services/session-record';
import { supabase } from '@/infrastructure/supabase/client';
import { enqueue, type OutboxChange } from '@/infrastructure/sync/outbox';

import { pushSession, SESSION_ENTITY } from './session-push';

export { SESSION_ENTITY };

/** A stored session as the progress/history features read it. */
export type StoredSession = {
  id: string;
  planSessionId: string | null;
  name: string;
  status: 'completed' | 'cancelled';
  startedAt: string;
  endedAt: string;
  activeSeconds: number;
};

type SessionRow = {
  id: string;
  plan_session_id: string | null;
  name: string;
  status: 'completed' | 'cancelled';
  started_at: string;
  ended_at: string;
  active_seconds: number;
};

const toStored = (r: SessionRow): StoredSession => ({
  id: r.id,
  planSessionId: r.plan_session_id,
  name: r.name,
  status: r.status,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  activeSeconds: r.active_seconds,
});

async function insertLocal(db: SQLiteDatabase, s: SessionRecord): Promise<boolean> {
  const res = await db.runAsync(
    `INSERT OR IGNORE INTO workout_sessions
       (id, user_id, plan_session_id, name, status, started_at, ended_at, active_seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    s.id,
    s.userId,
    s.planSessionId,
    s.name,
    s.status,
    s.startedAt,
    s.endedAt,
    s.activeSeconds,
  );
  if (res.changes === 0) return false; // already stored: duplicate submit or replayed pull
  for (const e of s.exercises) {
    await db.runAsync(
      `INSERT OR IGNORE INTO session_exercises
         (id, session_id, exercise_id, position, sets_done, reps_done, seconds_done, skipped)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      e.id,
      s.id,
      e.exerciseId,
      e.position,
      e.setsDone,
      e.repsDone,
      e.secondsDone,
      e.skipped ? 1 : 0,
    );
  }
  return true;
}

export const sessionRepository = {
  /**
   * Saves a finished session on device and queues it for upload, atomically.
   * Saving the same session id again is a no-op, so double taps and retries can't duplicate it.
   * Returns false when it was already saved.
   */
  async save(db: SQLiteDatabase, record: SessionRecord): Promise<boolean> {
    let inserted = false;
    await db.withExclusiveTransactionAsync(async (tx) => {
      inserted = await insertLocal(tx, record);
      if (inserted)
        await enqueue(tx, {
          userId: record.userId,
          entity: SESSION_ENTITY,
          entityId: record.id,
          op: 'upsert',
          payload: record,
        });
    });
    return inserted;
  },

  /** All of the user's sessions, newest first. Includes sessions not yet synced. */
  async list(db: SQLiteDatabase, userId: string): Promise<StoredSession[]> {
    const rows = await db.getAllAsync<SessionRow>(
      `SELECT id, plan_session_id, name, status, started_at, ended_at, active_seconds
         FROM workout_sessions WHERE user_id = ? ORDER BY started_at DESC`,
      userId,
    );
    return rows.map(toStored);
  },

  async get(db: SQLiteDatabase, userId: string, id: string): Promise<StoredSession | null> {
    const row = await db.getFirstAsync<SessionRow>(
      `SELECT id, plan_session_id, name, status, started_at, ended_at, active_seconds
         FROM workout_sessions WHERE user_id = ? AND id = ?`,
      userId,
      id,
    );
    return row ? toStored(row) : null;
  },

  async exercises(db: SQLiteDatabase, sessionId: string) {
    return db.getAllAsync<{
      exercise_id: string;
      position: number;
      sets_done: number;
      reps_done: number | null;
      seconds_done: number | null;
      skipped: number;
    }>(
      `SELECT exercise_id, position, sets_done, reps_done, seconds_done, skipped
         FROM session_exercises WHERE session_id = ? ORDER BY position`,
      sessionId,
    );
  },

  /** Used by the outbox flush. */
  push: (change: OutboxChange) => pushSession(supabase, change),

  /**
   * Copies the user's server sessions into the local store (e.g. first launch on a new phone),
   * so stats cover their whole history. Existing rows are left untouched.
   */
  async pull(db: SQLiteDatabase, userId: string): Promise<number> {
    const { data, error } = await supabase
      .from('workout_sessions')
      .select(
        'id, plan_session_id, status, started_at, ended_at, active_seconds, plan_sessions(name), session_exercises(id, exercise_id, position, sets_done, reps_done, seconds_done, skipped)',
      )
      .order('started_at', { ascending: false })
      .limit(1000); // shortcut: one page covers years of training; paginate if a user ever exceeds it
    if (error) throw error;

    const rows = pulledSchema.parse(data);
    let added = 0;
    await db.withExclusiveTransactionAsync(async (tx) => {
      for (const r of rows) {
        const record: SessionRecord = {
          id: r.id,
          userId,
          planSessionId: r.plan_session_id,
          name: r.plan_sessions?.name ?? 'Workout',
          status: r.status,
          // Normalize to the same ISO form local saves use, so date sorting stays consistent.
          startedAt: new Date(r.started_at).toISOString(),
          endedAt: new Date(r.ended_at).toISOString(),
          activeSeconds: r.active_seconds,
          exercises: r.session_exercises.map((e) => ({
            id: e.id,
            exerciseId: e.exercise_id,
            position: e.position,
            setsDone: e.sets_done,
            repsDone: e.reps_done,
            secondsDone: e.seconds_done,
            skipped: e.skipped,
          })),
        };
        if (await insertLocal(tx, record)) added++;
      }
    });
    return added;
  },
};

const pulledSchema = z.array(
  z.object({
    id: z.string(),
    plan_session_id: z.string().nullable(),
    status: z.enum(['completed', 'cancelled']),
    started_at: z.string(),
    ended_at: z.string(),
    active_seconds: z.number().int(),
    plan_sessions: z.object({ name: z.string() }).nullable(),
    session_exercises: z.array(
      z.object({
        id: z.string(),
        exercise_id: z.string(),
        position: z.number().int(),
        sets_done: z.number().int(),
        reps_done: z.number().int().nullable(),
        seconds_done: z.number().int().nullable(),
        skipped: z.boolean(),
      }),
    ),
  }),
);
