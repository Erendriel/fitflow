/**
 * Client-side preview of the server's workout reward (supabase/migrations/*_economy_ledgers_and_rewards.sql,
 * `_award_workout`). The server stays the source of truth; this only fills the summary before the sync lands.
 */
export type RewardSession = {
  status: 'completed' | 'cancelled';
  activeSeconds: number;
  /** Any exercise skipped (no bonus without exercise rows either). */
  anySkipped: boolean;
  hasExercises: boolean;
  /** Rewarded workouts already done earlier the same day (the server pays at most 3 a day). */
  rewardedEarlierToday: number;
};

export type Reward = { coins: number; xp: number };

export const MIN_REWARD_SECONDS = 300;
export const DAILY_REWARD_CAP = 3;

export function expectedReward(s: RewardSession): Reward | null {
  if (s.status !== 'completed' || s.activeSeconds < MIN_REWARD_SECONDS) return null;
  if (s.rewardedEarlierToday >= DAILY_REWARD_CAP) return null;
  return {
    coins: 10 + (s.hasExercises && !s.anySkipped ? 5 : 0),
    xp: 20 + Math.min(Math.floor(s.activeSeconds / 60), 60),
  };
}

export const rewardLabel = ({ coins, xp }: Reward) => `+${coins} coins · +${xp} XP`;
