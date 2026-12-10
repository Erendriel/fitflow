import type { Exercise } from '../schemas';
import { emptyFilters, filterExercises, hasActiveFilters, type ExerciseFilters } from './filter-exercises';

const ex = (id: string, name: string, over: Partial<Exercise> = {}): Exercise => ({
  id,
  slug: id,
  name,
  description: '',
  instructions: [],
  tips: [],
  category: 'full_body',
  muscle_groups: [],
  difficulty: 'beginner',
  equipment: ['none'],
  image_url: null,
  video_url: null,
  default_reps: 10,
  default_seconds: null,
  ...over,
});

const catalog: Exercise[] = [
  ex('1', 'Push-up', { category: 'chest', muscle_groups: ['chest', 'triceps'] }),
  ex('2', 'Dumbbell Bench Press', { category: 'chest', difficulty: 'intermediate', equipment: ['dumbbells'] }),
  ex('3', 'Barbell Deadlift', { category: 'back', difficulty: 'advanced', equipment: ['full_gym'], muscle_groups: ['hamstrings'] }),
  ex('4', 'Band Row', { category: 'back', equipment: ['resistance_bands'], muscle_groups: ['lats'] }),
  ex('5', 'Goblet Squat', { category: 'legs', difficulty: 'intermediate', equipment: ['none', 'dumbbells'] }),
  ex('6', 'Plank', { category: 'core', default_reps: null, default_seconds: 30, muscle_groups: ['abdominals'] }),
  ex('7', 'Élan Jump', { category: 'cardio' }),
];

const names = (f: Partial<ExerciseFilters>, favorites: string[] = []) =>
  filterExercises(catalog, { ...emptyFilters, ...f }, new Set(favorites)).map((e) => e.name);

test.each<[string, Partial<ExerciseFilters>, string[], string[]]>([
  ['no filters: everything, sorted by name', {}, [], ['Band Row', 'Barbell Deadlift', 'Dumbbell Bench Press', 'Élan Jump', 'Goblet Squat', 'Plank', 'Push-up']],
  ['search is case-insensitive on name', { query: 'PLANK' }, [], ['Plank']],
  ['search matches muscle groups', { query: 'lats' }, [], ['Band Row']],
  ['search matches the category label (core)', { query: 'core' }, [], ['Plank']],
  ['search ignores diacritics both ways', { query: 'elan' }, [], ['Élan Jump']],
  ['all search tokens must match', { query: 'push triceps' }, [], ['Push-up']],
  ['category', { category: 'chest' }, [], ['Dumbbell Bench Press', 'Push-up']],
  ['difficulty', { difficulty: 'intermediate' }, [], ['Dumbbell Bench Press', 'Goblet Squat']],
  ['bodyweight only', { equipment: ['none'] }, [], ['Élan Jump', 'Goblet Squat', 'Plank', 'Push-up']],
  ['dumbbells also allows bodyweight', { equipment: ['dumbbells'] }, [], ['Dumbbell Bench Press', 'Élan Jump', 'Goblet Squat', 'Plank', 'Push-up']],
  ['full gym includes dumbbells and bands', { equipment: ['full_gym'] }, [], ['Band Row', 'Barbell Deadlift', 'Dumbbell Bench Press', 'Élan Jump', 'Goblet Squat', 'Plank', 'Push-up']],
  ['favorites only', { favoritesOnly: true }, ['6', '1'], ['Plank', 'Push-up']],
  ['favorites only with none saved', { favoritesOnly: true }, [], []],
  ['combined: chest + dumbbells + intermediate', { category: 'chest', equipment: ['dumbbells'], difficulty: 'intermediate' }, [], ['Dumbbell Bench Press']],
  ['combined: back + bodyweight is empty', { category: 'back', equipment: ['none'] }, [], []],
  ['combined: search + favorites', { query: 'p', favoritesOnly: true }, ['1', '2'], ['Dumbbell Bench Press', 'Push-up']],
  ['no match', { query: 'zzz' }, [], []],
])('%s', (_, filters, favorites, expected) => {
  expect(names(filters, favorites)).toEqual(expected);
});

test('ties on name sort by id and the input is not mutated', () => {
  const input = [ex('b', 'Same'), ex('a', 'Same')];
  expect(filterExercises(input, emptyFilters, new Set()).map((e) => e.id)).toEqual(['a', 'b']);
  expect(input.map((e) => e.id)).toEqual(['b', 'a']);
});

test.each<[Partial<ExerciseFilters>, boolean]>([
  [{}, false],
  [{ query: '   ' }, false],
  [{ query: 'a' }, true],
  [{ category: 'core' }, true],
  [{ equipment: ['none'] }, true],
  [{ favoritesOnly: true }, true],
])('hasActiveFilters(%p) = %p', (f, expected) => {
  expect(hasActiveFilters({ ...emptyFilters, ...f })).toBe(expected);
});
