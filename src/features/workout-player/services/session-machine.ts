import { buildSteps, firstStepOfExercise, stepDurationMs, type PrescribedExercise, type Step } from './steps';

// Every time value is an epoch-ms timestamp passed in by the caller. Elapsed time is
// always derived from timestamps (never a counter), so backgrounding, JS stalls or
// a late timer tick cannot make the clock drift.

export type SessionStatus = 'not_started' | 'in_progress' | 'paused' | 'completed' | 'cancelled';

export type ExerciseResult = { setsDone: number; repsDone: number; secondsDone: number; skipped: boolean };

export type PlayerState = {
  status: SessionStatus;
  exercises: PrescribedExercise[];
  steps: Step[];
  stepIndex: number;
  startedAt: number | null;
  endedAt: number | null;
  stepStartedAt: number | null;
  /** When the current pause began (status 'paused'). */
  pausedAt: number | null;
  /** Paused time inside the current step; reset when the step changes. */
  stepPausedMs: number;
  totalPausedMs: number;
  results: ExerciseResult[];
};

export type PlayerEvent =
  | { type: 'START'; now: number }
  | { type: 'PAUSE'; now: number }
  | { type: 'RESUME'; now: number }
  /** Ends the current step: a finished set (optionally with reps done) or an early end to a rest. */
  | { type: 'COMPLETE_STEP'; now: number; reps?: number }
  | { type: 'SKIP_EXERCISE'; now: number }
  | { type: 'PREVIOUS_EXERCISE'; now: number }
  /** Applies timed steps that ran out while nobody was looking (e.g. app in background). */
  | { type: 'SYNC'; now: number }
  | { type: 'FINISH'; now: number }
  | { type: 'CANCEL'; now: number };

export type TransitionResult = { ok: true; state: PlayerState } | { ok: false; reason: string };

const ALLOWED: Record<SessionStatus, PlayerEvent['type'][]> = {
  not_started: ['START', 'CANCEL'],
  in_progress: ['PAUSE', 'COMPLETE_STEP', 'SKIP_EXERCISE', 'PREVIOUS_EXERCISE', 'SYNC', 'FINISH', 'CANCEL'],
  paused: ['RESUME', 'SYNC', 'FINISH', 'CANCEL'],
  completed: [],
  cancelled: [],
};

export function createPlayer(exercises: PrescribedExercise[]): PlayerState {
  if (exercises.length === 0) throw new Error('A workout needs at least one exercise');
  return {
    status: 'not_started',
    exercises,
    steps: buildSteps(exercises),
    stepIndex: 0,
    startedAt: null,
    endedAt: null,
    stepStartedAt: null,
    pausedAt: null,
    stepPausedMs: 0,
    totalPausedMs: 0,
    results: exercises.map(() => ({ setsDone: 0, repsDone: 0, secondsDone: 0, skipped: false })),
  };
}

export function canTransition(state: PlayerState, type: PlayerEvent['type']) {
  return ALLOWED[state.status].includes(type);
}

export function transition(state: PlayerState, event: PlayerEvent): TransitionResult {
  if (!canTransition(state, event.type)) {
    return { ok: false, reason: `${event.type} is not allowed while ${state.status}` };
  }
  if (state.startedAt !== null && event.now < (state.stepStartedAt ?? state.startedAt)) {
    return { ok: false, reason: 'Event time is before the current step started' };
  }
  const s = state;
  const now = event.now;
  switch (event.type) {
    case 'START':
      return ok({ ...s, status: 'in_progress', startedAt: now, stepStartedAt: now });
    case 'PAUSE':
      return ok({ ...catchUp(s, now), status: 'paused', pausedAt: now });
    case 'RESUME': {
      const pause = now - (s.pausedAt ?? now);
      return ok({
        ...s,
        status: 'in_progress',
        pausedAt: null,
        stepPausedMs: s.stepPausedMs + pause,
        totalPausedMs: s.totalPausedMs + pause,
      });
    }
    case 'SYNC':
      return ok(catchUp(s, now));
    case 'COMPLETE_STEP': {
      const caught = catchUp(s, now);
      if (caught.status !== 'in_progress') return ok(caught); // catching up already finished the workout
      return ok(completeCurrentStep(caught, now, event.reps));
    }
    case 'SKIP_EXERCISE': {
      const exIndex = currentStep(s).exerciseIndex;
      const results = s.results.map((r, i) => (i === exIndex && r.setsDone === 0 ? { ...r, skipped: true } : r));
      const next = firstStepOfExercise(s.steps, exIndex + 1);
      if (next === -1) return ok(finish({ ...s, results }, now, 'completed'));
      return ok(goToStep({ ...s, results }, next, now));
    }
    case 'PREVIOUS_EXERCISE': {
      const exIndex = currentStep(s).exerciseIndex;
      if (exIndex === 0) return { ok: false, reason: 'Already on the first exercise' };
      const target = exIndex - 1;
      // Going back un-skips it so the user can still do it.
      const results = s.results.map((r, i) => (i === target ? { ...r, skipped: false } : r));
      return ok(goToStep({ ...s, results }, firstStepOfExercise(s.steps, target), now));
    }
    case 'FINISH':
      return ok(finish(endPause(s, now), now, 'completed'));
    case 'CANCEL':
      return ok(finish(endPause(s, now), now, 'cancelled'));
  }
}

const ok = (state: PlayerState): TransitionResult => ({ ok: true, state });

export const currentStep = (s: PlayerState): Step => s.steps[s.stepIndex];

/** Active (non-paused) ms spent in the current step. */
export function stepElapsedMs(s: PlayerState, now: number): number {
  if (s.stepStartedAt === null) return 0;
  const end = s.status === 'paused' && s.pausedAt !== null ? s.pausedAt : now;
  return Math.max(0, end - s.stepStartedAt - s.stepPausedMs);
}

/** Remaining ms of a timed step (never negative), or null for rep-based sets. */
export function stepRemainingMs(s: PlayerState, now: number): number | null {
  const duration = stepDurationMs(currentStep(s));
  return duration === null ? null : Math.max(0, duration - stepElapsedMs(s, now));
}

/** Active workout time in ms, excluding pauses. */
export function activeMs(s: PlayerState, now: number): number {
  if (s.startedAt === null) return 0;
  const end = s.endedAt ?? (s.status === 'paused' && s.pausedAt !== null ? s.pausedAt : now);
  return Math.max(0, end - s.startedAt - s.totalPausedMs);
}

/**
 * Completes every timed step whose time ran out, each one ending exactly when its
 * timer did (not "now"), so the next step's clock starts at the right moment.
 * Stops at the first rep-based set, which only the user can end.
 */
function catchUp(s: PlayerState, now: number): PlayerState {
  let state = s;
  while (state.status === 'in_progress' || state.status === 'paused') {
    const duration = stepDurationMs(currentStep(state));
    if (duration === null || state.stepStartedAt === null) break;
    const stepEnd = state.stepStartedAt + state.stepPausedMs + duration;
    const effectiveNow = state.status === 'paused' && state.pausedAt !== null ? state.pausedAt : now;
    if (stepEnd > effectiveNow) break;
    state = completeCurrentStep(state, stepEnd);
  }
  return state;
}

function completeCurrentStep(s: PlayerState, at: number, reps?: number): PlayerState {
  const step = currentStep(s);
  let results = s.results;
  if (step.kind === 'work') {
    const r = s.results[step.exerciseIndex];
    const done: ExerciseResult = {
      setsDone: r.setsDone + 1,
      repsDone: r.repsDone + (step.reps !== null ? Math.max(0, reps ?? step.reps) : 0),
      secondsDone: r.secondsDone + (step.seconds !== null ? Math.round(stepElapsedMs(s, at) / 1000) : 0),
      skipped: false,
    };
    results = s.results.map((x, i) => (i === step.exerciseIndex ? done : x));
  }
  const next = s.stepIndex + 1;
  if (next >= s.steps.length) return finish({ ...s, results }, at, 'completed');
  return goToStep({ ...s, results }, next, at);
}

function goToStep(s: PlayerState, stepIndex: number, at: number): PlayerState {
  // pausedAt is left alone: if catch-up crosses into a new step during a pause, the time
  // between this step starting and the pause beginning was active time.
  return { ...s, stepIndex, stepStartedAt: at, stepPausedMs: 0 };
}

function endPause(s: PlayerState, now: number): PlayerState {
  if (s.status !== 'paused' || s.pausedAt === null) return s;
  const pause = now - s.pausedAt;
  return { ...s, pausedAt: null, totalPausedMs: s.totalPausedMs + pause, stepPausedMs: s.stepPausedMs + pause };
}

function finish(s: PlayerState, at: number, status: 'completed' | 'cancelled'): PlayerState {
  // Cancelling before START ends nothing that was timed.
  const startedAt = s.startedAt ?? at;
  return { ...s, status, startedAt, endedAt: at, pausedAt: null };
}
