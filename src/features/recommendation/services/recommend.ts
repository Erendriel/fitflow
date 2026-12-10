import { labels, levels, type Equipment, type Goal, type Level, type Location, type Preferences } from '@/features/onboarding/schemas';

/** The plan metadata the engine needs. `avgMinutes` is the mean `est_minutes` of the plan's sessions. */
export type PlanCandidate = {
  id: string;
  name: string;
  goal: Goal;
  level: Level;
  sessionsPerWeek: number;
  location: Location;
  equipment: readonly Equipment[];
  avgMinutes: number;
};

export type Recommendation = {
  planId: string;
  score: number;
  reason: 'exact' | 'closest' | 'fallback';
  explanation: string;
};

/**
 * Where a user's chosen location lets them train. Rules (docs/architecture.md §5, extended):
 * - home: home plans only (outdoor plans include runs and sprints).
 * - gym: gym plans, plus home plans (a gym has the floor space and kit a home plan needs).
 * - outdoors: outdoor plans, plus home plans (home plans are bodyweight or portable kit, doable in a park).
 * Gym plans are never offered outside a gym; the equipment filter enforces the kit on top of this.
 */
export const allowedLocations: Record<Location, readonly Location[]> = {
  home: ['home'],
  gym: ['gym', 'home'],
  outdoors: ['outdoors', 'home'],
};

/**
 * Equipment the user can use. Bodyweight (`none`) is always available, and a full gym
 * also has dumbbells and resistance bands, so a gym user who only ticked "Full gym" still matches.
 */
export function availableEquipment(user: readonly Equipment[]): Set<Equipment> {
  const set = new Set<Equipment>(['none', ...user]);
  if (set.has('full_gym')) {
    set.add('dumbbells');
    set.add('resistance_bands');
  }
  return set;
}

const levelIndex = (l: Level) => levels.indexOf(l);

/** Hard filter: kit, location, and never more than one level above the user (safety for beginners). */
export function isEligible(prefs: Preferences, plan: PlanCandidate): boolean {
  const kit = availableEquipment(prefs.equipment);
  return (
    plan.equipment.every((e) => kit.has(e)) &&
    allowedLocations[prefs.location].includes(plan.location) &&
    levelIndex(plan.level) - levelIndex(prefs.level) <= 1
  );
}

export const weights = { goal: 40, levelExact: 30, levelNear: 10, perDay: 8, perFiveMinutes: 1 } as const;

export function score(prefs: Preferences, plan: PlanCandidate): number {
  const levelGap = Math.abs(levelIndex(plan.level) - levelIndex(prefs.level));
  return (
    (plan.goal === prefs.goal ? weights.goal : 0) +
    (levelGap === 0 ? weights.levelExact : levelGap === 1 ? weights.levelNear : 0) -
    weights.perDay * Math.abs(plan.sessionsPerWeek - prefs.daysPerWeek) -
    // Fractional on purpose: 7 minutes off costs 1.4, so closer durations still win ties.
    (weights.perFiveMinutes * Math.abs(plan.avgMinutes - prefs.sessionMinutes)) / 5
  );
}

const isFallbackFor = (level: Level) => (p: PlanCandidate) =>
  p.goal === 'general_fitness' && p.level === level && p.equipment.every((e) => e === 'none');

/** Highest score wins; ties go to the lowest id so the result never depends on input order. */
export function recommend(prefs: Preferences, plans: readonly PlanCandidate[]): Recommendation {
  const ranked = plans
    .filter((p) => isEligible(prefs, p))
    .map((plan) => ({ plan, score: score(prefs, plan) }))
    .sort((a, b) => b.score - a.score || (a.plan.id < b.plan.id ? -1 : a.plan.id > b.plan.id ? 1 : 0));

  const best = ranked[0];
  if (best) {
    const exact = best.plan.goal === prefs.goal && best.plan.level === prefs.level;
    return {
      planId: best.plan.id,
      score: best.score,
      reason: exact ? 'exact' : 'closest',
      explanation: explain(prefs, best.plan, exact),
    };
  }

  const fallback = [...plans].sort((a, b) => (a.id < b.id ? -1 : 1)).find(isFallbackFor(prefs.level));
  if (!fallback) throw new Error(`No plan available for level ${prefs.level}`);
  return {
    planId: fallback.id,
    score: score(prefs, fallback),
    reason: 'fallback',
    explanation: `No plan fits your equipment and location yet, so we picked a no-equipment ${labels.level[prefs.level].toLowerCase()} plan you can do anywhere.`,
  };
}

const goalPhrase: Record<Goal, string> = {
  lose_weight: 'lose weight',
  build_muscle: 'build muscle',
  improve_endurance: 'improve endurance',
  stay_active: 'stay active',
  general_fitness: 'get fitter overall',
};

function explain(prefs: Preferences, plan: PlanCandidate, exact: boolean): string {
  const rhythm = `${plan.sessionsPerWeek} sessions a week, about ${Math.round(plan.avgMinutes)} min each.`;
  if (exact) {
    return `Built for your goal to ${goalPhrase[prefs.goal]} at ${labels.level[prefs.level].toLowerCase()} level. ${rhythm}`;
  }
  const matched = plan.goal === prefs.goal ? `It targets your goal to ${goalPhrase[prefs.goal]}` : `It's the closest match for your goal`;
  return `${matched} at ${labels.level[plan.level].toLowerCase()} level, with the equipment you have. ${rhythm}`;
}
