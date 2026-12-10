import Storage from 'expo-sqlite/kv-store';

import { supabase } from '@/infrastructure/supabase/client';

const onboardedKey = (userId: string) => `onboarded.${userId}`;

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
};
