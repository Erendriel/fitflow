import type { PlanCandidate } from '../recommend';

// Copy of supabase/seed.sql plan metadata; avgMinutes = mean est_minutes of each plan's sessions
// (read from the seeded DB). Update together with the seed.
const id = (n: number) => `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const P = {
  bodyweightBeginner: id(1),
  bodyweightIntermediate: id(2),
  bodyweightAdvanced: id(3),
  homeFatLoss: id(4),
  dumbbellHome: id(5),
  gymSplit: id(6),
  outdoorEndurance: id(7),
  everydayMovement: id(8),
  gymConditioning: id(9),
  outdoorSprint: id(10),
} as const;

export const seedPlans: PlanCandidate[] = [
  { id: P.bodyweightBeginner, name: 'Bodyweight Basics', goal: 'general_fitness', level: 'beginner', sessionsPerWeek: 3, location: 'home', equipment: ['none'], avgMinutes: 55 / 3 },
  { id: P.bodyweightIntermediate, name: 'Bodyweight Builder', goal: 'general_fitness', level: 'intermediate', sessionsPerWeek: 3, location: 'home', equipment: ['none'], avgMinutes: 85 / 3 },
  { id: P.bodyweightAdvanced, name: 'Bodyweight Mastery', goal: 'general_fitness', level: 'advanced', sessionsPerWeek: 4, location: 'home', equipment: ['none'], avgMinutes: 37.5 },
  { id: P.homeFatLoss, name: 'Home Fat-Loss Circuit', goal: 'lose_weight', level: 'beginner', sessionsPerWeek: 3, location: 'home', equipment: ['none', 'resistance_bands'], avgMinutes: 55 / 3 },
  { id: P.dumbbellHome, name: 'Dumbbell Strength at Home', goal: 'build_muscle', level: 'intermediate', sessionsPerWeek: 4, location: 'home', equipment: ['none', 'dumbbells'], avgMinutes: 27.5 },
  { id: P.gymSplit, name: 'Gym Muscle Split', goal: 'build_muscle', level: 'advanced', sessionsPerWeek: 5, location: 'gym', equipment: ['none', 'dumbbells', 'full_gym'], avgMinutes: 40 },
  { id: P.outdoorEndurance, name: 'Outdoor Endurance Builder', goal: 'improve_endurance', level: 'intermediate', sessionsPerWeek: 3, location: 'outdoors', equipment: ['none'], avgMinutes: 40 },
  { id: P.everydayMovement, name: 'Everyday Movement', goal: 'stay_active', level: 'beginner', sessionsPerWeek: 2, location: 'home', equipment: ['none', 'resistance_bands'], avgMinutes: 20 },
  { id: P.gymConditioning, name: 'Gym Conditioning', goal: 'lose_weight', level: 'intermediate', sessionsPerWeek: 3, location: 'gym', equipment: ['none', 'dumbbells', 'full_gym'], avgMinutes: 35 },
  { id: P.outdoorSprint, name: 'Outdoor Sprint & Strength', goal: 'improve_endurance', level: 'advanced', sessionsPerWeek: 4, location: 'outdoors', equipment: ['none'], avgMinutes: 42.5 },
];
