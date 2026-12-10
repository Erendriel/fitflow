import { z } from 'zod';

import { readThrough, type CacheDb } from '@/infrastructure/db/cache';
import { supabase } from '@/infrastructure/supabase/client';

// Coins and XP are written only by the server (ledger triggers and RPCs); the client reads them.

const walletSchema = z.object({
  coins: z.number().int(),
  xp: z.number().int(),
  level: z.number().int(),
  level_xp: z.number().int(),
  next_level_xp: z.number().int(),
});
export type Wallet = z.infer<typeof walletSchema>;

const shieldEventSchema = z.object({ week_start: z.string(), kind: z.enum(['bought', 'consumed']) });

const shopItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  kind: z.enum(['streak_shield', 'program_unlock', 'cosmetic']),
  title: z.string(),
  price: z.number().int(),
  plan_id: z.string().nullable(),
});
export type ShopItem = z.infer<typeof shopItemSchema>;

const coachSchema = z.object({
  coach: z.enum(['bro', 'sis']),
  coach_band: z.string().nullable(),
  /** null = the free starter outfit. */
  coach_outfit: z.string().nullable(),
});
export type CoachChoice = z.infer<typeof coachSchema>;

/** Server error codes raised by purchase_item / profile updates (SQLSTATE P0001, code in message). */
export const ECONOMY_ERRORS = [
  'insufficient_coins',
  'shield_limit',
  'already_owned',
  'item_not_found',
  'cosmetic_not_owned',
] as const;
export type EconomyError = (typeof ECONOMY_ERRORS)[number];
export const economyErrorCode = (e: unknown): EconomyError | null => {
  const msg =
    e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : '';
  return (ECONOMY_ERRORS as readonly string[]).includes(msg) ? (msg as EconomyError) : null;
};

export const economyRepository = {
  /** Balance, XP and level. Cached so the header still shows numbers offline. */
  async wallet(db: CacheDb, userId: string): Promise<Wallet> {
    const { data } = await readThrough(db, `wallet.${userId}`, walletSchema, async () => {
      const { data, error } = await supabase.rpc('wallet').single();
      if (error) throw error;
      return data;
    });
    return data;
  },

  /** Shield purchases and server-side consumptions, the client streak's source of truth. */
  async shieldEvents(db: CacheDb, userId: string) {
    const { data } = await readThrough(db, `shields.${userId}`, z.array(shieldEventSchema), async () => {
      // Evaluating the streak first lets the server record consumptions for weeks that just ended.
      const streak = await supabase.rpc('weekly_streak');
      if (streak.error) throw streak.error;
      const { data, error } = await supabase
        .from('streak_shield_events')
        .select('week_start, kind')
        .eq('user_id', userId);
      if (error) throw error;
      return data;
    });
    return data.map((e) => ({ weekStart: e.week_start, kind: e.kind }));
  },

  /** Pays the weekly target / comeback / milestone rewards for a week. Idempotent server-side. */
  async claimWeek(weekStart: string) {
    const { data, error } = await supabase.rpc('claim_week_rewards', { p_week_start: weekStart }).single();
    if (error) throw error;
    return data;
  },

  async shop(db: CacheDb, userId: string) {
    const { data } = await readThrough(
      db,
      `shop.${userId}`,
      z.object({ items: z.array(shopItemSchema), owned: z.array(z.string()) }),
      async () => {
        const [items, owned] = await Promise.all([
          supabase
            .from('shop_items')
            .select('id, code, kind, title, price, plan_id')
            .eq('active', true)
            .order('price'),
          supabase.from('user_unlocks').select('item_id').eq('user_id', userId),
        ]);
        if (items.error) throw items.error;
        if (owned.error) throw owned.error;
        return { items: items.data, owned: owned.data.map((o) => o.item_id) };
      },
    );
    return data;
  },

  /** Returns the new balance. `requestId` makes a retried tap free (no double charge). */
  async purchase(itemId: string, requestId: string): Promise<number> {
    const { data, error } = await supabase.rpc('purchase_item', {
      p_item_id: itemId,
      p_request_id: requestId,
    });
    if (error) throw error;
    return data;
  },

  async coach(db: CacheDb, userId: string): Promise<CoachChoice> {
    const { data } = await readThrough(db, `coach.${userId}`, coachSchema, async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('coach, coach_band, coach_outfit')
        .eq('id', userId)
        .single();
      if (error) throw error;
      return data;
    });
    return data;
  },

  async setCoach(userId: string, patch: Partial<CoachChoice>) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
    if (error) throw error;
  },

  /** Keeps the server's day/week boundaries in the user's local time. */
  async syncTimezone(userId: string, timezone: string) {
    const { error } = await supabase.from('profiles').update({ timezone }).eq('id', userId);
    if (error) throw error;
  },
};
