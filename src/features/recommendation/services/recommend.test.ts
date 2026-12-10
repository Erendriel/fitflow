import type { Goal, Level, Preferences } from '@/features/onboarding/schemas';

import { P, seedPlans } from './__fixtures__/seed-plans';
import { availableEquipment, isEligible, recommend, score } from './recommend';

const prefs = (over: Partial<Preferences> = {}): Preferences => ({
  goal: 'general_fitness',
  level: 'beginner',
  daysPerWeek: 3,
  sessionMinutes: 30,
  location: 'home',
  equipment: ['none'],
  ...over,
});

type Row = [Goal, Level, string, 'exact' | 'closest'];

describe('every goal × level, fully equipped gym user (3 days, 30 min)', () => {
  const gym: Partial<Preferences> = { location: 'gym', equipment: ['full_gym'] };
  test.each<Row>([
    ['lose_weight', 'beginner', P.homeFatLoss, 'exact'],
    ['build_muscle', 'beginner', P.dumbbellHome, 'closest'],
    ['improve_endurance', 'beginner', P.bodyweightBeginner, 'closest'], // ties with homeFatLoss: lowest id wins
    ['stay_active', 'beginner', P.everydayMovement, 'exact'],
    ['general_fitness', 'beginner', P.bodyweightBeginner, 'exact'],
    ['lose_weight', 'intermediate', P.gymConditioning, 'exact'],
    ['build_muscle', 'intermediate', P.dumbbellHome, 'exact'],
    ['improve_endurance', 'intermediate', P.bodyweightIntermediate, 'closest'], // endurance plans are outdoors
    ['stay_active', 'intermediate', P.everydayMovement, 'closest'],
    ['general_fitness', 'intermediate', P.bodyweightIntermediate, 'exact'],
    ['lose_weight', 'advanced', P.gymConditioning, 'closest'],
    ['build_muscle', 'advanced', P.gymSplit, 'exact'],
    ['improve_endurance', 'advanced', P.bodyweightAdvanced, 'closest'],
    ['stay_active', 'advanced', P.everydayMovement, 'closest'],
    ['general_fitness', 'advanced', P.bodyweightAdvanced, 'exact'],
  ])('%s / %s → %s (%s)', (goal, level, planId, reason) => {
    expect(recommend(prefs({ ...gym, goal, level }), seedPlans)).toMatchObject({ planId, reason });
  });
});

describe('every goal × level, home user with no equipment gets the bodyweight plan for their level', () => {
  const bodyweight: Record<Level, string> = {
    beginner: P.bodyweightBeginner,
    intermediate: P.bodyweightIntermediate,
    advanced: P.bodyweightAdvanced,
  };
  const goals: Goal[] = ['lose_weight', 'build_muscle', 'improve_endurance', 'stay_active', 'general_fitness'];
  const levels: Level[] = ['beginner', 'intermediate', 'advanced'];
  test.each(goals.flatMap((g) => levels.map((l) => [g, l] as const)))('%s / %s', (goal, level) => {
    const r = recommend(prefs({ goal, level }), seedPlans);
    expect(r.planId).toBe(bodyweight[level]);
    expect(r.reason).toBe(goal === 'general_fitness' ? 'exact' : 'closest');
  });
});

describe('outdoor endurance user (4 days, 45 min)', () => {
  const outdoors = { goal: 'improve_endurance', location: 'outdoors', daysPerWeek: 4, sessionMinutes: 45 } as const;
  test.each<[Level, string, 'exact' | 'closest']>([
    ['beginner', P.outdoorEndurance, 'closest'], // never the advanced sprint plan: more than one level up
    ['intermediate', P.outdoorEndurance, 'exact'],
    ['advanced', P.outdoorSprint, 'exact'],
  ])('%s → %s', (level, planId, reason) => {
    expect(recommend(prefs({ ...outdoors, level }), seedPlans)).toMatchObject({ planId, reason });
  });
});

describe('equipment filtering', () => {
  test('none is always available, full gym implies dumbbells and bands', () => {
    expect([...availableEquipment([])]).toEqual(['none']);
    expect(availableEquipment(['full_gym'])).toEqual(new Set(['none', 'full_gym', 'dumbbells', 'resistance_bands']));
  });

  test.each<[string, Partial<Preferences>, string]>([
    ['dumbbells unlock the dumbbell plan', { goal: 'build_muscle', level: 'intermediate', equipment: ['dumbbells'] }, P.dumbbellHome],
    ['without dumbbells it is out', { goal: 'build_muscle', level: 'intermediate', equipment: ['none'] }, P.bodyweightIntermediate],
    ['bands unlock the band circuit', { goal: 'lose_weight', equipment: ['resistance_bands'] }, P.homeFatLoss],
    ['without bands it is out', { goal: 'lose_weight', equipment: ['none'] }, P.bodyweightBeginner],
    ['gym plan needs full gym kit', { goal: 'lose_weight', level: 'intermediate', location: 'gym', equipment: ['dumbbells'] }, P.bodyweightIntermediate],
  ])('%s', (_, over, planId) => {
    expect(recommend(prefs(over), seedPlans).planId).toBe(planId);
  });
});

describe('location rules', () => {
  const byId = (id: string) => seedPlans.find((p) => p.id === id)!;
  const kit: Partial<Preferences> = { equipment: ['full_gym'] };

  test.each<[Preferences['location'], string, boolean]>([
    ['home', P.bodyweightBeginner, true],
    ['home', P.gymConditioning, false],
    ['home', P.outdoorEndurance, false],
    ['gym', P.gymConditioning, true],
    ['gym', P.bodyweightBeginner, true],
    ['gym', P.outdoorEndurance, false],
    ['outdoors', P.outdoorEndurance, true],
    ['outdoors', P.everydayMovement, true],
    ['outdoors', P.gymConditioning, false],
  ])('%s user, plan %s eligible: %s', (location, planId, eligible) => {
    expect(isEligible(prefs({ ...kit, level: 'intermediate', location }), byId(planId))).toBe(eligible);
  });

  test('a home user with gym kit still never gets a gym plan', () => {
    const r = recommend(prefs({ goal: 'build_muscle', level: 'advanced', equipment: ['full_gym'] }), seedPlans);
    expect(r).toMatchObject({ planId: P.dumbbellHome, reason: 'closest' });
  });

  test('an outdoor user can take a home plan', () => {
    const r = recommend(prefs({ goal: 'stay_active', location: 'outdoors', equipment: ['resistance_bands'] }), seedPlans);
    expect(r).toMatchObject({ planId: P.everydayMovement, reason: 'exact' });
  });
});

describe('scoring and determinism', () => {
  test('weights follow the architecture doc', () => {
    const plan = { ...seedPlans[0], sessionsPerWeek: 3, avgMinutes: 30 };
    expect(score(prefs(), plan)).toBe(70); // goal 40 + exact level 30
    expect(score(prefs({ daysPerWeek: 5 }), plan)).toBe(54); // -8 per day
    expect(score(prefs({ sessionMinutes: 40 }), plan)).toBe(68); // -1 per 5 min
    expect(score(prefs({ level: 'intermediate' }), plan)).toBe(50); // one level away +10
  });

  test('input order does not change the result', () => {
    const p = prefs({ goal: 'improve_endurance', location: 'gym', equipment: ['full_gym'] });
    const expected = recommend(p, seedPlans);
    expect(recommend(p, [...seedPlans].reverse())).toEqual(expected);
    expect(recommend(p, [...seedPlans.slice(5), ...seedPlans.slice(0, 5)])).toEqual(expected);
  });

  test('explanation mentions the rhythm', () => {
    expect(recommend(prefs(), seedPlans).explanation).toMatch(/3 sessions a week, about 18 min each/);
  });
});

describe('fallback', () => {
  // A catalog where nothing passes the filter for a home user (every plan moved to a gym).
  const gymOnly = seedPlans.map((p) => ({ ...p, location: 'gym' as const }));

  test.each<[Level, string]>([
    ['beginner', P.bodyweightBeginner],
    ['intermediate', P.bodyweightIntermediate],
    ['advanced', P.bodyweightAdvanced],
  ])('%s → bodyweight general fitness plan', (level, planId) => {
    const r = recommend(prefs({ level, goal: 'build_muscle' }), gymOnly);
    expect(r).toMatchObject({ planId, reason: 'fallback' });
    expect(r.explanation).toMatch(/no-equipment/);
  });

  test('throws when the catalog has no fallback plan', () => {
    expect(() => recommend(prefs(), [])).toThrow('No plan available');
  });
});
