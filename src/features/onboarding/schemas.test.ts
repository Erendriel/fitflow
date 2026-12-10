import { isStepValid, onboardingSchema, profileFormSchema, steps, toggleEquipment, type Draft } from './schemas';

const complete: Draft = {
  name: 'Ana',
  age: 30,
  goal: 'build_muscle',
  level: 'intermediate',
  daysPerWeek: 4,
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
