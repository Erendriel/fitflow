import { z } from 'zod';

import type { Database } from '@/infrastructure/supabase/database.types';

type Enums = Database['public']['Enums'];

// `satisfies` keeps these lists in step with the Postgres enums.
export const CATEGORIES = ['full_body', 'chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio'] as const satisfies readonly Enums['exercise_category'][];
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const satisfies readonly Enums['experience_level'][];
export const EQUIPMENT = ['none', 'dumbbells', 'resistance_bands', 'full_gym'] as const satisfies readonly Enums['equipment'][];

export const exerciseSchema = z.object({
  id: z.string().min(1),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  instructions: z.array(z.string()),
  tips: z.array(z.string()),
  category: z.enum(CATEGORIES),
  muscle_groups: z.array(z.string()),
  difficulty: z.enum(DIFFICULTIES),
  equipment: z.array(z.enum(EQUIPMENT)).min(1),
  image_url: z.string().nullable(),
  video_url: z.string().nullable(),
  default_reps: z.number().int().positive().nullable(),
  default_seconds: z.number().int().positive().nullable(),
});

export const exerciseListSchema = z.array(exerciseSchema);

export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseCategory = Exercise['category'];
export type Difficulty = Exercise['difficulty'];
export type Equipment = Exercise['equipment'][number];
