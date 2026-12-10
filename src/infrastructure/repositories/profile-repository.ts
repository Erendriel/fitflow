import Storage from 'expo-sqlite/kv-store';
import { z } from 'zod';

import { readThrough, type CacheDb } from '@/infrastructure/db/cache';
import { supabase } from '@/infrastructure/supabase/client';

const onboardedKey = (userId: string) => `onboarded.${userId}`;

const profileSchema = z.object({ name: z.string().nullable(), age: z.number().int().nullable() });
export type Profile = z.infer<typeof profileSchema>;

export const profileRepository = {
  /**
   * Whether the user finished onboarding. The answer is cached on device so the
   * app opens straight into the right place when offline.
   */
  async isOnboarded(userId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('user_preferences')
      .select('onboarded_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      const cached = await Storage.getItemAsync(onboardedKey(userId));
      if (cached !== null) return cached === 'true';
      throw error;
    }
    const onboarded = !!data?.onboarded_at;
    await Storage.setItemAsync(onboardedKey(userId), String(onboarded));
    return onboarded;
  },

  /** Record onboarding completion on device, so an offline relaunch still opens the app. */
  async markOnboarded(userId: string) {
    await Storage.setItemAsync(onboardedKey(userId), 'true');
  },

  async get(db: CacheDb, userId: string): Promise<Profile> {
    const { data } = await readThrough(db, `profile.${userId}`, profileSchema, async () => {
      const { data, error } = await supabase.from('profiles').select('name, age').eq('id', userId).single();
      if (error) throw error;
      return data;
    });
    return data;
  },

  /** Profiles are created by the sign-up trigger, so this is an update, never an insert. */
  async update(userId: string, patch: { name: string; age: number }) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
    if (error) throw error;
  },
};
