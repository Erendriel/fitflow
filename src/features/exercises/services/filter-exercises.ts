import type { Difficulty, Equipment, Exercise, ExerciseCategory } from '../schemas';
import { categoryLabels } from './labels';

export type ExerciseFilters = {
  query: string;
  category: ExerciseCategory | null;
  difficulty: Difficulty | null;
  /** Equipment the user has. Empty = no equipment filter. */
  equipment: Equipment[];
  favoritesOnly: boolean;
};

export const emptyFilters: ExerciseFilters = {
  query: '',
  category: null,
  difficulty: null,
  equipment: [],
  favoritesOnly: false,
};

export function hasActiveFilters(f: ExerciseFilters): boolean {
  return f.query.trim() !== '' || !!f.category || !!f.difficulty || f.equipment.length > 0 || f.favoritesOnly;
}

// A full gym also has dumbbells and bands.
const includes: Partial<Record<Equipment, Equipment[]>> = { full_gym: ['dumbbells', 'resistance_bands'] };

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip diacritics: "préss" matches "press"
    .toLowerCase();

/**
 * Pure, deterministic catalog filter. An exercise's equipment list means "any of these works",
 * and bodyweight (`none`) is always available. Search tokens must all match the name, a muscle
 * group or the category label. Sorted by name, then id.
 */
export function filterExercises(
  exercises: readonly Exercise[],
  f: ExerciseFilters,
  favorites: ReadonlySet<string>,
): Exercise[] {
  const tokens = normalize(f.query).split(/\s+/).filter(Boolean);
  const available = new Set<Equipment>(['none', ...f.equipment.flatMap((e) => [e, ...(includes[e] ?? [])])]);

  return exercises
    .filter((ex) => {
      if (f.category && ex.category !== f.category) return false;
      if (f.difficulty && ex.difficulty !== f.difficulty) return false;
      if (f.equipment.length > 0 && !ex.equipment.some((e) => available.has(e))) return false;
      if (f.favoritesOnly && !favorites.has(ex.id)) return false;
      if (tokens.length === 0) return true;
      const haystack = normalize([ex.name, categoryLabels[ex.category], ...ex.muscle_groups].join(' '));
      return tokens.every((t) => haystack.includes(t));
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
