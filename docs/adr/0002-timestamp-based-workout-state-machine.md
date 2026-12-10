# ADR 0002: Timestamp-based workout state machine

**Status:** accepted · 2026-12-10

## Context
The guided player runs timed sets, rep sets and rests while the phone is locked, the app is backgrounded, or the OS kills the process. An incrementing counter (`setInterval` adding a second) drifts when JS stalls and stops entirely in the background. Double taps and effect re-runs must not save a workout twice.

## Decision
- **Pure reducer.** [`session-machine.ts`](../../src/features/workout-player/services/session-machine.ts) exports `transition(state, event)` with no React and no IO. Every event carries `now` (epoch ms) from the caller.
- **Validated transitions.** An `ALLOWED` table lists the events each status accepts: `not_started → in_progress ⇄ paused → completed | cancelled`. Both end states accept nothing. An invalid event (or one timestamped before the current step started) returns `{ ok: false, reason }` and the store leaves state untouched.
- **Time from timestamps only.** State stores `startedAt`, `stepStartedAt`, `pausedAt`, `stepPausedMs` and `totalPausedMs`. Elapsed and remaining time are derived (`stepElapsedMs`, `stepRemainingMs`, `activeMs`). A 250 ms tick in [`use-player-clock.ts`](../../src/features/workout-player/hooks/use-player-clock.ts) only drives re-renders.
- **Catch-up.** The `SYNC` event (dispatched on mount and on every return to the foreground) completes every timed step whose time ran out, each ending at its own scheduled end rather than at `now`, so the next step's clock starts at the right moment. It stops at the first rep-based set, which only the user can end.
- **Persistence.** The Zustand store ([`store.ts`](../../src/features/workout-player/store.ts)) persists the active session to `expo-sqlite/kv-store` with the synchronous API, so a killed app resumes the same workout before the first render. A persisted session from a different user is never resumed.
- **Idempotent save.** The session UUID is generated on the client when the workout begins. [`buildSessionRecord`](../../src/features/workout-player/services/session-record.ts) derives child row ids from it, so building the same session twice yields identical rows. `sessionRepository.save` uses `INSERT OR IGNORE` locally and the server push upserts with `ignoreDuplicates`. `useSaveSession` also ignores a second call while one is in flight.

## Consequences
- Background time, JS stalls and process death do not change the recorded times.
- The machine is covered by plain unit tests with fixed timestamps (`session-machine.test.ts`); no fake timers needed for the core logic.
- Timed steps that end in the background advance silently; there is no local notification at rest end yet.
- The screen stays on during an active workout (`useKeepAwake` in `active-workout.tsx`), which costs battery by design.
