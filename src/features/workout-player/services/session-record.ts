import { activeMs, type PlayerState } from './session-machine';

/** What gets persisted for a finished workout (locally, then synced to Supabase). */
export type SessionRecord = {
  id: string;
  userId: string;
  planSessionId: string | null;
  name: string;
  status: 'completed' | 'cancelled';
  startedAt: string; // ISO
  endedAt: string; // ISO
  activeSeconds: number;
  exercises: {
    id: string;
    exerciseId: string;
    position: number; // 1-based, matches the server CHECK
    setsDone: number;
    repsDone: number | null;
    secondsDone: number | null;
    skipped: boolean;
  }[];
};

type Ids = { id: string; userId: string; planSessionId: string | null; name: string };

/**
 * Builds the record for a finished player. Child ids are derived from the session id,
 * so building the same session twice yields identical rows (retries stay idempotent).
 */
export function buildSessionRecord(state: PlayerState, ids: Ids): SessionRecord {
  if (state.status !== 'completed' && state.status !== 'cancelled') {
    throw new Error(`Cannot record a session that is ${state.status}`);
  }
  if (state.startedAt === null || state.endedAt === null) throw new Error('Session has no start/end time');

  return {
    ...ids,
    status: state.status,
    startedAt: new Date(state.startedAt).toISOString(),
    endedAt: new Date(state.endedAt).toISOString(),
    activeSeconds: Math.round(activeMs(state, state.endedAt) / 1000),
    exercises: state.exercises.map((ex, i) => {
      const r = state.results[i];
      return {
        id: childId(ids.id, i + 1),
        exerciseId: ex.exerciseId,
        position: i + 1,
        setsDone: r.setsDone,
        repsDone: ex.reps !== null ? r.repsDone : null,
        secondsDone: ex.seconds !== null ? r.secondsDone : null,
        // Never started and never completed a set: skipped explicitly or left behind.
        skipped: r.skipped || r.setsDone === 0,
      };
    }),
  };
}

/** Deterministic UUID-shaped id for the n-th exercise of a session (last 12 hex digits replaced). */
export function childId(sessionId: string, position: number): string {
  return sessionId.slice(0, 24) + position.toString(16).padStart(12, '0');
}
