import type { IconName } from '@/shared/components';

import type { ExerciseCategory } from '../schemas';

export const categoryIcons: Record<ExerciseCategory, IconName> = {
  full_body: { ios: 'figure.strengthtraining.functional', android: 'sports_gymnastics' },
  chest: { ios: 'figure.strengthtraining.traditional', android: 'fitness_center' },
  back: { ios: 'figure.rower', android: 'rowing' },
  shoulders: { ios: 'figure.arms.open', android: 'accessibility_new' },
  arms: { ios: 'dumbbell', android: 'exercise' },
  legs: { ios: 'figure.step.training', android: 'directions_walk' },
  core: { ios: 'figure.core.training', android: 'self_improvement' },
  cardio: { ios: 'figure.run', android: 'directions_run' },
};

export const heartIcon = { ios: 'heart', android: 'favorite_border' } as const satisfies IconName;
export const heartFillIcon = { ios: 'heart.fill', android: 'favorite' } as const satisfies IconName;
