/** One exercise as prescribed by a plan session. Exactly one of reps / seconds is set. */
export type PrescribedExercise = {
  exerciseId: string;
  name: string;
  sets: number;
  reps: number | null;
  seconds: number | null;
  restSeconds: number;
};

export type WorkStep = {
  kind: 'work';
  exerciseIndex: number;
  set: number; // 1-based
  totalSets: number;
  reps: number | null;
  seconds: number | null;
};

export type RestStep = { kind: 'rest'; exerciseIndex: number; seconds: number };

export type Step = WorkStep | RestStep;

/**
 * Flattens a session into the exact sequence the player walks through:
 * every set is a work step, followed by its rest (none after the very last set).
 */
export function buildSteps(exercises: PrescribedExercise[]): Step[] {
  const steps: Step[] = [];
  exercises.forEach((ex, exerciseIndex) => {
    for (let set = 1; set <= ex.sets; set++) {
      steps.push({ kind: 'work', exerciseIndex, set, totalSets: ex.sets, reps: ex.reps, seconds: ex.seconds });
      const isLast = exerciseIndex === exercises.length - 1 && set === ex.sets;
      if (!isLast && ex.restSeconds > 0) steps.push({ kind: 'rest', exerciseIndex, seconds: ex.restSeconds });
    }
  });
  return steps;
}

/** Duration of a step in ms, or null when the user ends it (rep-based sets). */
export function stepDurationMs(step: Step): number | null {
  if (step.kind === 'rest') return step.seconds * 1000;
  return step.seconds !== null ? step.seconds * 1000 : null;
}

export function firstStepOfExercise(steps: Step[], exerciseIndex: number): number {
  return steps.findIndex((s) => s.kind === 'work' && s.exerciseIndex === exerciseIndex);
}
