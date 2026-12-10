import { z } from 'zod';

// Values mirror the Postgres enums (supabase/migrations/*_enums_and_catalog.sql).
export const goals = [
  'lose_weight',
  'build_muscle',
  'improve_endurance',
  'stay_active',
  'general_fitness',
] as const;
export const levels = ['beginner', 'intermediate', 'advanced'] as const;
export const locations = ['home', 'gym', 'outdoors'] as const;
export const equipmentOptions = ['none', 'dumbbells', 'resistance_bands', 'full_gym'] as const;
export const dayOptions = [1, 2, 3, 4, 5, 6, 7] as const;
export const minuteOptions = [15, 20, 30, 45, 60] as const;

export type Goal = (typeof goals)[number];
export type Level = (typeof levels)[number];
export type Location = (typeof locations)[number];
export type Equipment = (typeof equipmentOptions)[number];

export const labels = {
  goal: {
    lose_weight: 'Lose weight',
    build_muscle: 'Build muscle',
    improve_endurance: 'Improve endurance',
    stay_active: 'Stay active',
    general_fitness: 'General fitness',
  },
  level: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' },
  location: { home: 'Home', gym: 'Gym', outdoors: 'Outdoors' },
  equipment: {
    none: 'No equipment',
    dumbbells: 'Dumbbells',
    resistance_bands: 'Resistance bands',
    full_gym: 'Full gym',
  },
} as const satisfies {
  goal: Record<Goal, string>;
  level: Record<Level, string>;
  location: Record<Location, string>;
  equipment: Record<Equipment, string>;
};

export const goalSchema = z.enum(goals);
export const levelSchema = z.enum(levels);
export const locationSchema = z.enum(locations);
export const equipmentSchema = z.enum(equipmentOptions);

const age = z
  .number({ error: 'Enter your age.' })
  .int('Use whole years.')
  .min(13, 'You need to be at least 13.')
  .max(100, 'Enter an age up to 100.');

export const profileStepSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(60, 'Use at most 60 characters.'),
  age,
});

/** The same rules for the text form, whose age field is a string until submit. */
export const profileFormSchema = profileStepSchema.extend({
  age: z.string().trim().min(1, 'Enter your age.').transform(Number).pipe(age),
});

const trainingDaysSchema = z.array(z.number().int().min(1).max(7));
type TrainingDaysInput = { daysPerWeek?: number; trainingDays?: readonly number[] | null };
/** Picked days (when present) must be distinct and exactly as many as the weekly goal (DB check too). */
const trainingDaysMatch = ({ daysPerWeek, trainingDays }: TrainingDaysInput) =>
  trainingDays == null || (trainingDays.length === daysPerWeek && new Set(trainingDays).size === trainingDays.length);
const trainingDaysIssue = { message: 'Pick one day for each workout of the week.', path: ['trainingDays'] };

export const coachSchema = z.enum(['bro', 'sis']);

export const preferencesSchema = z
  .object({
    goal: goalSchema,
    level: levelSchema,
    daysPerWeek: z.number().int().min(1).max(7),
    sessionMinutes: z.number().int().min(10).max(120), // DB check: 10..120
    location: locationSchema,
    equipment: z.array(equipmentSchema).min(1, 'Pick at least one option.'),
    /** Planned ISO weekdays (1 = Mon). Absent = an even spread of daysPerWeek. */
    trainingDays: trainingDaysSchema.nullish(),
  })
  .refine(trainingDaysMatch, trainingDaysIssue);

/** Onboarding also asks for the coach, and the training days are required there. */
export const onboardingSchema = profileStepSchema
  .extend(preferencesSchema.shape)
  .extend({ coach: coachSchema, trainingDays: trainingDaysSchema })
  .refine(trainingDaysMatch, trainingDaysIssue);

export type ProfileValues = z.output<typeof profileStepSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type OnboardingValues = z.output<typeof onboardingSchema>;
// trainingDays has its own picker, not a generic preference input.
export type PreferenceField = Exclude<keyof Preferences, 'trainingDays'>;

/** Onboarding order. After profile and coach, every step edits one preference field. */
export const steps = [
  'profile',
  'coach',
  'goal',
  'level',
  'daysPerWeek',
  'trainingDays',
  'sessionMinutes',
  'location',
  'equipment',
] as const;
export type Step = (typeof steps)[number];

const stepSchemas: Record<Step, z.ZodType> = {
  profile: profileStepSchema,
  coach: coachSchema,
  goal: preferencesSchema.shape.goal,
  level: preferencesSchema.shape.level,
  daysPerWeek: preferencesSchema.shape.daysPerWeek,
  trainingDays: z
    .object({ daysPerWeek: preferencesSchema.shape.daysPerWeek, trainingDays: trainingDaysSchema })
    .refine(trainingDaysMatch),
  sessionMinutes: preferencesSchema.shape.sessionMinutes,
  location: preferencesSchema.shape.location,
  equipment: preferencesSchema.shape.equipment,
};

export type Draft = Partial<OnboardingValues>;

export function isStepValid(step: Step, draft: Draft): boolean {
  const value =
    step === 'profile'
      ? { name: draft.name, age: draft.age }
      : step === 'trainingDays'
        ? { daysPerWeek: draft.daysPerWeek, trainingDays: draft.trainingDays }
        : draft[step];
  return stepSchemas[step].safeParse(value).success;
}

/**
 * Weekday multi-select with a fixed count: tapping a picked day removes it; a new day is added only
 * while fewer than `count` are picked. Returns ISO weekdays sorted Mon..Sun.
 */
export function toggleTrainingDay(current: readonly number[], day: number, count: number): number[] {
  if (current.includes(day)) return current.filter((d) => d !== day);
  if (current.length >= count) return [...current];
  return [...current, day].sort((a, b) => a - b);
}

/** "No equipment" and real equipment are mutually exclusive in the picker. */
export function toggleEquipment(current: readonly Equipment[], item: Equipment): Equipment[] {
  if (item === 'none') return ['none'];
  const rest = current.filter((e) => e !== 'none');
  return rest.includes(item) ? rest.filter((e) => e !== item) : [...rest, item];
}
