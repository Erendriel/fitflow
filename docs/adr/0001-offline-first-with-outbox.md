# ADR 0001: Offline-first storage with an outbox

**Status:** accepted · 2026-12-09 · updated 2026-12-10 to match the implementation

## Context
People train in gyms with bad signal or outdoors with none. A completed workout must never be lost or block on the network. The backend is Supabase (Postgres + Auth), reached over the network.

## Decision
- SQLite on device (`expo-sqlite`) is the source of truth for workout sessions: the local `workout_sessions` and `session_exercises` tables feed history, stats, streaks and achievements, including sessions not yet synced.
- Saving a session inserts the local rows and an `outbox` row inside the same exclusive transaction ([`session-repository.ts`](../../src/infrastructure/repositories/session-repository.ts)).
- When the device is online (on reconnect, on return to foreground, right after a save), the outbox is pushed oldest first; a failure stops the flush so the server sees changes in order, and the row's `attempts` and `last_error` are updated. Rows are deleted only after the server accepts them ([`outbox.ts`](../../src/infrastructure/sync/outbox.ts)).
- Outbox rows carry a `user_id`; only the signed-in user's rows are flushed (see [ADR 0005](0005-security-model.md)).
- Server writes are upserts on client-generated UUIDs with `ignoreDuplicates`, so retrying after a lost response is safe.
- Once per launch per user, the server history is pulled into the local tables (`INSERT OR IGNORE`), so a new phone sees the full history.
- Server reads (catalog, active plan, preferences, favorites) go through TanStack Query and a read-through SQLite `cache` table ([`cache.ts`](../../src/infrastructure/db/cache.ts)): network first, validated with Zod, cached copy returned when the fetch fails.

## Consequences
- The UI never waits on the network to save a workout.
- Other writes (favorites, preferences, plan assignment, achievement unlocks) are online calls, not queued. Offline they fail: user-initiated ones show an error to retry (favorites update optimistically and roll back), and achievement unlocks are recomputed from local sessions and re-sent on a later change or launch.
- Conflicts are last-write-wins per entity. Sessions are append-only, so this never loses user work. Multi-device editing of the same record would need per-field timestamps or CRDTs.
- A row the server rejects permanently blocks the rows behind it; there is no dead-letter handling yet.
