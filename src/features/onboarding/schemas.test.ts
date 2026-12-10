import {
  isStepValid,
  onboardingSchema,
  preferencesSchema,
  profileFormSchema,
  steps,
  toggleEquipment,
  toggleTrainingDay,
  type Draft,
} from './schemas';

const complete: Draft = {
  name: 'Ana',
  age: 30,
  goal: 'build_muscle',
  level: 'intermediate',
  coach: 'bro',
  daysPerWeek: 4,
  trainingDays: [1, 2, 4, 5],
  sessionMinutes: 45,
  location: 'gym',
  equipment: ['full_gym'],
};

describe('profile step', () => {
  test('trims the name and coerces age text', () => {
    expect(profileFormSchema.parse({ name: '  Ana ', age: '30' })).toEqual({ name: 'Ana', age: 30 });
  });

  test.each([
    [{ name: '', age: '30' }, 'name'],
    [{ name: 'x'.repeat(61), age: '30' }, 'name'],
    [{ name: 'Ana', age: '' }, 'age'],
    [{ name: 'Ana', age: '12' }, 'age'],
    [{ name: 'Ana', age: '101' }, 'age'],
    [{ name: 'Ana', age: '30.5' }, 'age'],
    [{ name: 'Ana', age: 'abc' }, 'age'],
  ])('rejects %o on %s', (input, field) => {
    expect(profileFormSchema.safeParse(input).error?.issues[0].path).toEqual([field]);
  });
});

describe('step validation', () => {
  test('a complete draft passes every step and the full schema', () => {
    for (const step of steps) expect(isStepValid(step, complete)).toBe(true);
    expect(onboardingSchema.safeParse(complete).success).toBe(true);
  });

  test.each<[(typeof steps)[number], Draft]>([
    ['profile', { ...complete, age: undefined }],
    ['goal', { ...complete, goal: undefined }],
    ['level', { ...complete, level: undefined }],
    ['daysPerWeek', { ...complete, daysPerWeek: 0 }],
    ['daysPerWeek', { ...complete, daysPerWeek: 8 }],
    ['coach', { ...complete, coach: undefined }],
    ['trainingDays', { ...complete, trainingDays: undefined }],
    ['trainingDays', { ...complete, trainingDays: [1, 2, 4] }],
    ['trainingDays', { ...complete, trainingDays: [1, 2, 4, 5, 6] }],
    ['trainingDays', { ...complete, trainingDays: [1, 1, 4, 5] }],
    ['trainingDays', { ...complete, trainingDays: [0, 2, 4, 5] }],
    ['trainingDays', { ...complete, daysPerWeek: 3 }],
    ['sessionMinutes', { ...complete, sessionMinutes: 5 }],
    ['location', { ...complete, location: undefined }],
    ['equipment', { ...complete, equipment: [] }],
  ])('%s is invalid for %o', (step, draft) => {
    expect(isStepValid(step, draft)).toBe(false);
    expect(onboardingSchema.safeParse(draft).success).toBe(false);
  });
});

describe('toggleEquipment', () => {
  test.each<[Parameters<typeof toggleEquipment>[0], Parameters<typeof toggleEquipment>[1], string[]]>([
    [[], 'dumbbells', ['dumbbells']],
    [['none'], 'dumbbells', ['dumbbells']],
    [['dumbbells'], 'none', ['none']],
    [['dumbbells', 'full_gym'], 'dumbbells', ['full_gym']],
    [['dumbbells'], 'resistance_bands', ['dumbbells', 'resistance_bands']],
  ])('%o + %s → %o', (current, item, expected) => {
    expect(toggleEquipment(current, item)).toEqual(expected);
  });
});

describe('preferences training days', () => {
  const { name: _n, age: _a, coach: _c, ...prefs } = complete;
  test.each([
    ['absent', undefined, true],
    ['null (default spread)', null, true],
    ['matching the weekly goal', [1, 3, 5, 7], true],
    ['too few', [1, 3, 5], false],
    ['duplicated', [1, 1, 3, 5], false],
  ])('%s → %s', (_, trainingDays, ok) => {
    expect(preferencesSchema.safeParse({ ...prefs, trainingDays }).success).toBe(ok);
  });
});

describe('toggleTrainingDay', () => {
  test.each<[number[], number, number, number[]]>([
    [[], 3, 3, [3]],
    [[5, 1], 3, 3, [1, 3, 5]], // added and sorted Mon..Sun
    [[1, 3], 3, 3, [1]], // unpick
    [[1, 3, 5], 2, 3, [1, 3, 5]], // full: a new day is refused
    [[1, 3, 5], 5, 3, [1, 3]], // full: unpicking still works
    [[7], 1, 1, [7]], // one-day goal
  ])('%o + %i (of %i) → %o', (current, day, count, expected) => {
    expect(toggleTrainingDay(current, day, count)).toEqual(expected);
  });
});
