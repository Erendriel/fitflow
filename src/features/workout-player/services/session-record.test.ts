import { createPlayer, transition, type PlayerEvent, type PlayerState } from './session-machine';
import { buildSessionRecord, childId } from './session-record';

const T0 = Date.UTC(2026, 11, 10, 7, 0, 0);
const at = (sec: number) => T0 + sec * 1000;
const ids = { id: '3f2b6c1e-8a4d-4c2b-9e7f-0123456789ab', userId: 'u1', planSessionId: 'ps1', name: 'Upper body' };

function run(state: PlayerState, ...events: PlayerEvent[]) {
  return events.reduce((st, e) => {
    const r = transition(st, e);
    if (!r.ok) throw new Error(r.reason);
    return r.state;
  }, state);
}

const player = () =>
  createPlayer([
    { exerciseId: 'push', name: 'Push-up', sets: 2, reps: 10, seconds: null, restSeconds: 0 },
    { exerciseId: 'plank', name: 'Plank', sets: 1, reps: null, seconds: 30, restSeconds: 0 },
    { exerciseId: 'squat', name: 'Squat', sets: 1, reps: 12, seconds: null, restSeconds: 0 },
  ]);

test('completed session: timings, results and skipped exercises', () => {
  const done = run(
    player(),
    { type: 'START', now: at(0) },
    { type: 'COMPLETE_STEP', now: at(20), reps: 10 },
    { type: 'PAUSE', now: at(25) },
    { type: 'RESUME', now: at(85) }, // 60 s pause excluded
    { type: 'COMPLETE_STEP', now: at(100), reps: 9 },
    { type: 'SKIP_EXERCISE', now: at(101) }, // skip plank
    { type: 'FINISH', now: at(110) }, // squat never done
  );
  const r = buildSessionRecord(done, ids);
  expect(r).toMatchObject({
    status: 'completed',
    startedAt: '2026-12-10T07:00:00.000Z',
    endedAt: '2026-12-10T07:01:50.000Z',
    activeSeconds: 50,
  });
  expect(r.exercises.map((e) => [e.position, e.setsDone, e.repsDone, e.secondsDone, e.skipped])).toEqual([
    [1, 2, 19, null, false],
    [2, 0, null, 0, true],
    [3, 0, 0, null, true],
  ]);
});

test('is deterministic, so a retried save writes identical rows', () => {
  const done = run(player(), { type: 'START', now: at(0) }, { type: 'CANCEL', now: at(5) });
  expect(buildSessionRecord(done, ids)).toEqual(buildSessionRecord(done, ids));
  expect(buildSessionRecord(done, ids).status).toBe('cancelled');
});

test('refuses unfinished sessions', () => {
  const running = run(player(), { type: 'START', now: at(0) });
  expect(() => buildSessionRecord(running, ids)).toThrow(/in_progress/);
});

test('child ids are valid, unique UUID-shaped strings', () => {
  const a = childId(ids.id, 1);
  const b = childId(ids.id, 2);
  expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  expect(a).not.toBe(b);
});
