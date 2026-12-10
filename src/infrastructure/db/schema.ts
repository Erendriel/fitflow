import type { SQLiteDatabase } from 'expo-sqlite';

// Each entry runs once, in order; PRAGMA user_version records how many have run.
// Never edit a migration that has shipped: append a new one.
// Feature tables (catalog cache, local sessions) are added in their phase.
const MIGRATIONS: string[] = [
  `
  CREATE TABLE outbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    op TEXT NOT NULL CHECK (op IN ('upsert','delete')),
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
  );
  `,
  // Read-through cache for server data (catalog, active plan) so it works offline.
  `
  CREATE TABLE cache (
    key TEXT PRIMARY KEY NOT NULL,
    json TEXT NOT NULL,
    fetched_at TEXT NOT NULL
  );
  `,
  // Completed/cancelled workouts. Local copy is the source for stats and history (works
  // offline, includes sessions not yet synced). Mirrors the server tables plus a display name.
  `
  CREATE TABLE workout_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    plan_session_id TEXT,
    name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('completed','cancelled')),
    started_at TEXT NOT NULL,
    ended_at TEXT NOT NULL,
    active_seconds INTEGER NOT NULL CHECK (active_seconds >= 0)
  );
  CREATE INDEX idx_sessions_user_started ON workout_sessions(user_id, started_at DESC);

  CREATE TABLE session_exercises (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    sets_done INTEGER NOT NULL,
    reps_done INTEGER,
    seconds_done INTEGER,
    skipped INTEGER NOT NULL DEFAULT 0,
    UNIQUE (session_id, position)
  );
  `,
  // Outbox rows belong to a user: after an account switch on the same phone, only the
  // signed-in user's changes may be pushed (the server stamps rows with auth.uid()).
  `
  ALTER TABLE outbox ADD COLUMN user_id TEXT;
  CREATE INDEX idx_outbox_user ON outbox(user_id, id);
  `,
];

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(MIGRATIONS[v]);
      await tx.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
