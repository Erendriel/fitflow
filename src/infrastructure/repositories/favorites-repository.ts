import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import { readThrough, type CacheDb } from '@/infrastructure/db/cache';
import type { Database } from '@/infrastructure/supabase/database.types';

const idsSchema = z.array(z.string());

/**
 * Takes the client so integration tests can pass one with in-memory auth storage.
 * RLS scopes every call to the signed-in user; user_id defaults to auth.uid() on insert.
 */
export function createFavoritesRepository(client: SupabaseClient<Database>) {
  return {
    /** Favorite exercise ids. Cached per user so the favorites filter works offline. */
    list(db: CacheDb, userId: string) {
      return readThrough(db, `favorites.${userId}`, idsSchema, async () => {
        const { data, error } = await client.from('user_favorites').select('exercise_id').eq('user_id', userId);
        if (error) throw error;
        return data.map((row) => row.exercise_id);
      });
    },

    /** Idempotent: adding an existing favorite is a no-op, so double taps and retries are safe. */
    async add(exerciseId: string) {
      const { error } = await client
        .from('user_favorites')
        .upsert({ exercise_id: exerciseId }, { onConflict: 'user_id,exercise_id', ignoreDuplicates: true });
      if (error) throw error;
    },

    /** Idempotent: removing a missing favorite deletes nothing and succeeds. */
    async remove(exerciseId: string) {
      const { error } = await client.from('user_favorites').delete().eq('exercise_id', exerciseId);
      if (error) throw error;
    },
  };
}

export type FavoritesRepository = ReturnType<typeof createFavoritesRepository>;
