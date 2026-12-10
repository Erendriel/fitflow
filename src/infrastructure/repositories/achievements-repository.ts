import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import { ACHIEVEMENT_CODES, type AchievementCode } from '@/features/progress/services/achievements';
import type { Database } from '@/infrastructure/supabase/database.types';

// Kept free of the app's Supabase client and native modules so it can run in Node tests.

const rowsSchema = z.array(z.object({ code: z.enum(ACHIEVEMENT_CODES), unlocked_at: z.string() }));

export type Unlock = { code: AchievementCode; unlockedAt: string };

/**
 * Unlocks are derived from local sessions; the server copy is a mirror. RLS scopes every call
 * to the signed-in user and user_id defaults to auth.uid().
 */
export function createAchievementsRepository(client: SupabaseClient<Database>) {
  return {
    /** Idempotent: an existing (user, code) row is left as is, so the first unlock date wins and retries are safe. */
    async upsertUnlocked(unlocks: readonly Unlock[]) {
      if (!unlocks.length) return;
      const { error } = await client
        .from('user_achievements')
        .upsert(
          unlocks.map((u) => ({ code: u.code, unlocked_at: u.unlockedAt })),
          { onConflict: 'user_id,code', ignoreDuplicates: true },
        );
      if (error) throw error;
    },

    async list(): Promise<Unlock[]> {
      const { data, error } = await client.from('user_achievements').select('code, unlocked_at').order('unlocked_at');
      if (error) throw error;
      return rowsSchema.parse(data).map((r) => ({ code: r.code, unlockedAt: r.unlocked_at }));
    },
  };
}

export type AchievementsRepository = ReturnType<typeof createAchievementsRepository>;
