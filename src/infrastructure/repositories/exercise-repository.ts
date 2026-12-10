import { exerciseListSchema } from '@/features/exercises/schemas';
import { readThrough, type CacheDb } from '@/infrastructure/db/cache';
import { supabase } from '@/infrastructure/supabase/client';

const COLUMNS =
  'id, slug, name, description, instructions, tips, category, muscle_groups, difficulty, equipment, image_url, video_url, default_reps, default_seconds';

// Bump the version when the cached shape changes.
const CACHE_KEY = 'exercises.all.v1';

export const exerciseRepository = {
  /**
   * The whole catalog (~40 rows): fetched once, filtered on device. Falls back to the
   * last cached copy offline, so the library and exercise details keep working.
   */
  list(db: CacheDb) {
    return readThrough(db, CACHE_KEY, exerciseListSchema, async () => {
      const { data, error } = await supabase.from('exercises').select(COLUMNS).order('name');
      if (error) throw error;
      return data;
    });
  },
};
