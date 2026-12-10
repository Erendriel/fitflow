import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { exerciseRepository } from '@/infrastructure/repositories/exercise-repository';

export const exercisesKey = ['exercises'] as const;

export function useExercises() {
  const db = useSQLiteContext();
  return useQuery({ queryKey: exercisesKey, queryFn: () => exerciseRepository.list(db) });
}

/** One exercise, read from the cached catalog query so details also work offline. `null` = not found. */
export function useExercise(id: string) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: exercisesKey,
    queryFn: () => exerciseRepository.list(db),
    select: (result) => result.data.find((e) => e.id === id) ?? null,
  });
}
