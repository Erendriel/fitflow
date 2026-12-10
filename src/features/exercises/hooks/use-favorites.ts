import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { useSession } from '@/features/auth/session-provider';
import type { Cached } from '@/infrastructure/db/cache';
import { createFavoritesRepository } from '@/infrastructure/repositories/favorites-repository';
import { supabase } from '@/infrastructure/supabase/client';

const repo = createFavoritesRepository(supabase);
const favoritesKey = (userId: string | undefined) => ['favorites', userId] as const;
const toSet = (result: Cached<string[]>) => new Set(result.data);

/** Favorite exercise ids as a Set. */
export function useFavorites() {
  const db = useSQLiteContext();
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: favoritesKey(userId),
    queryFn: () => repo.list(db, userId!),
    enabled: !!userId,
    select: toSet,
  });
}

export type ToggleFavorite = { exerciseId: string; favorite: boolean };

/** Optimistic add/remove; rolls back when the server rejects it. */
export function useToggleFavorite() {
  const queryClient = useQueryClient();
  const key = favoritesKey(useSession().session?.user.id);

  return useMutation({
    mutationFn: ({ exerciseId, favorite }: ToggleFavorite) => (favorite ? repo.add(exerciseId) : repo.remove(exerciseId)),
    onMutate: async ({ exerciseId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Cached<string[]>>(key);
      const ids = new Set(previous?.data);
      if (favorite) ids.add(exerciseId);
      else ids.delete(exerciseId);
      queryClient.setQueryData<Cached<string[]>>(key, {
        data: [...ids],
        fromCache: previous?.fromCache ?? false,
        fetchedAt: previous?.fetchedAt ?? new Date().toISOString(),
      });
      return { previous };
    },
    onError: (_error, _vars, ctx) => {
      queryClient.setQueryData(key, ctx?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
