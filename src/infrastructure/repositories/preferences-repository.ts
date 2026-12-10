import { preferencesSchema, type Preferences } from '@/features/onboarding/schemas';
import { readThrough, type CacheDb } from '@/infrastructure/db/cache';
import { supabase } from '@/infrastructure/supabase/client';

const COLUMNS = 'goal, level, days_per_week, session_minutes, location, equipment, training_days';

export const preferencesRepository = {
  /** The user's training preferences (camelCase domain shape), or null before onboarding. Works offline. */
  async get(db: CacheDb, userId: string): Promise<Preferences | null> {
    const { data } = await readThrough(
      db,
      `preferences.${userId}`,
      preferencesSchema.nullable(),
      async () => {
        const { data, error } = await supabase
          .from('user_preferences')
          .select(COLUMNS)
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;
        return (
          data && {
            goal: data.goal,
            level: data.level,
            daysPerWeek: data.days_per_week,
            sessionMinutes: data.session_minutes,
            location: data.location,
            equipment: data.equipment,
            trainingDays: data.training_days,
          }
        );
      },
    );
    return data;
  },

  /**
   * Idempotent upsert keyed by user. Pass `onboardedAt` only when finishing onboarding;
   * otherwise the column is left out so edits keep the original value.
   */
  async save(userId: string, prefs: Preferences, onboardedAt?: Date) {
    const p = preferencesSchema.parse(prefs);
    const { error } = await supabase.from('user_preferences').upsert(
      {
        user_id: userId,
        goal: p.goal,
        level: p.level,
        days_per_week: p.daysPerWeek,
        session_minutes: p.sessionMinutes,
        location: p.location,
        equipment: p.equipment,
        // Stale picks (days per week changed) are dropped so the DB falls back to the default spread.
        training_days: p.trainingDays?.length === p.daysPerWeek ? p.trainingDays : null,
        ...(onboardedAt && { onboarded_at: onboardedAt.toISOString() }),
      },
      { onConflict: 'user_id' },
    );
    if (error) throw error;
  },
};
