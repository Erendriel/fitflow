import type { Difficulty, Equipment, Exercise, ExerciseCategory } from '../schemas';

export const categoryLabels: Record<ExerciseCategory, string> = {
  full_body: 'Full body',
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  arms: 'Arms',
  legs: 'Legs',
  core: 'Core',
  cardio: 'Cardio',
};

export const difficultyLabels: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const equipmentLabels: Record<Equipment, string> = {
  none: 'Bodyweight',
  dumbbells: 'Dumbbells',
  resistance_bands: 'Bands',
  full_gym: 'Full gym',
};

/** "10 reps" or "30 sec" (the DB guarantees exactly one of the two). */
export function formatTarget(ex: Pick<Exercise, 'default_reps' | 'default_seconds'>): string {
  return ex.default_reps != null ? `${ex.default_reps} reps` : `${ex.default_seconds} sec`;
}

/** Any of the listed options works, e.g. "Bodyweight / Dumbbells". */
export function formatEquipment(ex: Pick<Exercise, 'equipment'>): string {
  return ex.equipment.map((e) => equipmentLabels[e]).join(' / ');
}
