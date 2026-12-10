import { daysBetween, toLocalDay } from '@/core/dates';

import { completedChronological, type ProgressSession, type ToDay } from './stats';

/** Codes are fixed by the `user_achievements.code` CHECK constraint. */
export const ACHIEVEMENT_CODES = ['first_step', 'consistency', 'one_week_strong', 'getting_stronger', 'dedicated'] as const;
export type AchievementCode = (typeof ACHIEVEMENT_CODES)[number];

type Metric = 'workouts' | 'days' | 'streak';

export const ACHIEVEMENTS: Record<AchievementCode, { title: string; requirement: string; metric: Metric; target: number }> = {
  first_step: { title: 'First Step', requirement: 'Complete your first workout.', metric: 'workouts', target: 1 },
  consistency: { title: 'Consistency', requirement: 'Train on 3 different days.', metric: 'days', target: 3 },
  one_week_strong: { title: 'One Week Strong', requirement: 'Train 7 days in a row.', metric: 'streak', target: 7 },
  getting_stronger: { title: 'Getting Stronger', requirement: 'Complete 10 workouts.', metric: 'workouts', target: 10 },
  dedicated: { title: 'Dedicated', requirement: 'Complete 25 workouts.', metric: 'workouts', target: 25 },
};

export type Achievement = {
  code: AchievementCode;
  title: string;
  requirement: string;
  unlocked: boolean;
  /** startedAt of the completed session that met the requirement; null while locked. */
  unlockedAt: string | null;
  progress: { current: number; target: number };
};

/**
 * Replays completed sessions oldest first and records the session that first crossed each
 * threshold, so unlock dates are deterministic and recomputable from history alone.
 */
export function evaluateAchievements(sessions: readonly ProgressSession[], toDay: ToDay = toLocalDay): Achievement[] {
  const best: Record<Metric, number> = { workouts: 0, days: 0, streak: 0 };
  const unlockedAt: Partial<Record<AchievementCode, string>> = {};
  let lastDay: string | null = null;
  let run = 0;

  for (const s of completedChronological(sessions)) {
    const day = toDay(s.startedAt);
    best.workouts++;
    if (day !== lastDay) {
      best.days++;
      run = lastDay && daysBetween(lastDay, day) === 1 ? run + 1 : 1;
      best.streak = Math.max(best.streak, run);
      lastDay = day;
    }
    for (const code of ACHIEVEMENT_CODES) {
      const a = ACHIEVEMENTS[code];
      if (!unlockedAt[code] && best[a.metric] >= a.target) unlockedAt[code] = s.startedAt;
    }
  }

  return ACHIEVEMENT_CODES.map((code) => {
    const a = ACHIEVEMENTS[code];
    return {
      code,
      title: a.title,
      requirement: a.requirement,
      unlocked: !!unlockedAt[code],
      unlockedAt: unlockedAt[code] ?? null,
      progress: { current: Math.min(best[a.metric], a.target), target: a.target },
    };
  });
}

/** Achievements unlocked in `after` that were still locked in `before` (e.g. caused by a just-saved session). */
export function newlyUnlocked(before: readonly Achievement[], after: readonly Achievement[]): Achievement[] {
  const had = new Set(before.filter((a) => a.unlocked).map((a) => a.code));
  return after.filter((a) => a.unlocked && !had.has(a.code));
}
