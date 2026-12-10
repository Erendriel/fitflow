import {
  activeMs,
  createPlayer,
  currentStep,
  stepRemainingMs,
  transition,
  type PlayerEvent,
  type PlayerState,
} from './session-machine';
import { buildSteps, type PrescribedExercise } from './steps';

const T0 = 1_800_000_000_000;
const s = (sec: number) => T0 + sec * 1000;

const pushups: PrescribedExercise = { exerciseId: 'push', name: 'Push-up', sets: 2, reps: 10, seconds: null, restSeconds: 30 };
const plank: PrescribedExercise = { exerciseId: 'plank', name: 'Plank', sets: 1, reps: null, seconds: 40, restSeconds: 20 };
const squat: PrescribedExercise = { exerciseId: 'squat', name: 'Squat', sets: 1, reps: 12, seconds: null, restSeconds: 0 };

/** Applies events in order, failing the test on any rejected transition. */
function run(state: PlayerState, ...events: PlayerEvent[]) {
  return events.reduce((st, e) => {
    const r = transition(st, e);
    if (!r.ok) throw new Error(r.reason);
    return r.state;
  }, state);
}

describe('buildSteps', () => {
  test('sets with rests between them, none after the last set', () => {
    const steps = buildSteps([pushups, plank]);
    expect(steps.map((x) => x.kind)).toEqual(['work', 'rest', 'work', 'rest', 'work']);
  });
  test('zero rest adds no rest step', () => {
    expect(buildSteps([squat, squat]).map((x) => x.kind)).toEqual(['work', 'work']);
  });
});

describe('transitions', () => {
  test('happy path completes and records results', () => {
    const end = run(
      createPlayer([pushups, plank]),
      { type: 'START', now: s(0) },
      { type: 'COMPLETE_STEP', now: s(20), reps: 10 }, // set 1
      { type: 'COMPLETE_STEP', now: s(30) }, // rest ended early
      { type: 'COMPLETE_STEP', now: s(50), reps: 8 }, // set 2
      { type: 'SYNC', now: s(50 + 30 + 40) }, // rest + plank both time out
    );
    expect(end.status).toBe('completed');
    expect(end.results[0]).toEqual({ setsDone: 2, repsDone: 18, secondsDone: 0, skipped: false });
    expect(end.results[1]).toEqual({ setsDone: 1, repsDone: 0, secondsDone: 40, skipped: false });
    expect(end.endedAt).toBe(s(120)); // when the plank timer ended, not when SYNC was called
  });

  test.each<[string, PlayerEvent['type'][]]>([
    ['not_started', ['PAUSE', 'RESUME', 'COMPLETE_STEP', 'SKIP_EXERCISE', 'FINISH']],
    ['completed', ['START', 'PAUSE', 'RESUME', 'COMPLETE_STEP', 'CANCEL', 'FINISH']],
  ])('rejects invalid events while %s', (status, types) => {
    let st = createPlayer([squat]);
    if (status === 'completed') st = run(st, { type: 'START', now: s(0) }, { type: 'FINISH', now: s(1) });
    for (const type of types) expect(transition(st, { type, now: s(2) } as PlayerEvent).ok).toBe(false);
  });

  test('paused rejects set actions and a second pause', () => {
    const st = run(createPlayer([squat]), { type: 'START', now: s(0) }, { type: 'PAUSE', now: s(5) });
    expect(transition(st, { type: 'PAUSE', now: s(6) }).ok).toBe(false);
    expect(transition(st, { type: 'COMPLETE_STEP', now: s(6) }).ok).toBe(false);
  });

  test('cancel is terminal and keeps partial results', () => {
    const st = run(
      createPlayer([pushups]),
      { type: 'START', now: s(0) },
      { type: 'COMPLETE_STEP', now: s(10), reps: 10 },
      { type: 'CANCEL', now: s(15) },
    );
    expect(st.status).toBe('cancelled');
    expect(st.results[0].setsDone).toBe(1);
    expect(transition(st, { type: 'START', now: s(16) }).ok).toBe(false);
  });

  test('rejects events stamped before the current step began', () => {
    const st = run(createPlayer([squat]), { type: 'START', now: s(10) });
    expect(transition(st, { type: 'COMPLETE_STEP', now: s(5) }).ok).toBe(false);
  });
});

describe('timer (timestamp based)', () => {
  test('remaining time is derived from timestamps, so late ticks do not drift', () => {
    const st = run(createPlayer([plank]), { type: 'START', now: s(0) });
    expect(stepRemainingMs(st, s(10))).toBe(30_000);
    expect(stepRemainingMs(st, s(10) + 7)).toBe(29_993); // no rounding accumulates
    expect(stepRemainingMs(st, s(99))).toBe(0); // never negative
  });

  test('pause freezes the countdown and is excluded from active time', () => {
    const st = run(
      createPlayer([plank]),
      { type: 'START', now: s(0) },
      { type: 'PAUSE', now: s(10) },
    );
    expect(stepRemainingMs(st, s(500))).toBe(30_000); // frozen while paused
    const resumed = run(st, { type: 'RESUME', now: s(70) });
    expect(stepRemainingMs(resumed, s(80))).toBe(20_000);
    expect(activeMs(resumed, s(80))).toBe(20_000);
  });

  test('coming back from background applies every timer that ran out, in order', () => {
    // set 1 (reps) -> rest 30s -> set 2 (reps): only the rest is timed
    const st = run(
      createPlayer([pushups]),
      { type: 'START', now: s(0) },
      { type: 'COMPLETE_STEP', now: s(20), reps: 10 },
      { type: 'SYNC', now: s(20 + 300) }, // 5 min in background
    );
    expect(currentStep(st)).toMatchObject({ kind: 'work', set: 2 }); // stops at the rep set
    expect(st.stepStartedAt).toBe(s(50)); // started when the rest ended, not on return
  });

  test('a timer that ran out before a pause keeps the active time between', () => {
    // plank 40s -> rest 20s -> squat. Pause at 50s: plank ended at 40, rest ran 10s.
    const st = run(
      createPlayer([plank, squat]),
      { type: 'START', now: s(0) },
      { type: 'PAUSE', now: s(50) },
    );
    expect(currentStep(st).kind).toBe('rest');
    expect(stepRemainingMs(st, s(999))).toBe(10_000);
    expect(activeMs(st, s(999))).toBe(50_000);
  });
});

describe('navigation', () => {
  test('skip marks an untouched exercise as skipped and jumps to the next', () => {
    const st = run(createPlayer([pushups, squat]), { type: 'START', now: s(0) }, { type: 'SKIP_EXERCISE', now: s(3) });
    expect(st.results[0].skipped).toBe(true);
    expect(currentStep(st)).toMatchObject({ kind: 'work', exerciseIndex: 1 });
  });

  test('skipping the last exercise completes the workout', () => {
    const st = run(createPlayer([squat]), { type: 'START', now: s(0) }, { type: 'SKIP_EXERCISE', now: s(3) });
    expect(st.status).toBe('completed');
  });

  test('previous goes back to the first set and un-skips', () => {
    const st = run(
      createPlayer([pushups, squat]),
      { type: 'START', now: s(0) },
      { type: 'SKIP_EXERCISE', now: s(3) },
      { type: 'PREVIOUS_EXERCISE', now: s(5) },
    );
    expect(currentStep(st)).toMatchObject({ kind: 'work', exerciseIndex: 0, set: 1 });
    expect(st.results[0].skipped).toBe(false);
  });

  test('previous on the first exercise is rejected', () => {
    const st = run(createPlayer([pushups]), { type: 'START', now: s(0) });
    expect(transition(st, { type: 'PREVIOUS_EXERCISE', now: s(1) }).ok).toBe(false);
  });
});

test('an empty workout cannot be created', () => {
  expect(() => createPlayer([])).toThrow();
});
