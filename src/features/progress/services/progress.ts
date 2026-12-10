import { toLocalDay } from '@/core/dates';

import { evaluateAchievements } from './achievements';
import { streaks, totals, trainingDays, weekDays, weeklyHistory, type ProgressSession, type ToDay } from './stats';

export type ProgressStats = ReturnType<typeof computeProgress>;

/** Everything the Progress tab shows, derived from persisted sessions only. `target` null = no plan or preferences. */
export function computeProgress(
  sessions: readonly ProgressSession[],
  { now, target, toDay = toLocalDay }: { now: Date; target: number | null; toDay?: ToDay },
) {
  const today = toDay(now.toISOString());
  const days = weekDays(sessions, today, toDay);
  const thisWeek = days.reduce((a, b) => a + b, 0);
  return {
    today,
    totals: totals(sessions),
    streak: streaks(trainingDays(sessions, toDay), today),
    week: { days, count: thisWeek, target, progress: target ? Math.min(1, thisWeek / target) : 0 },
    weeks: weeklyHistory(sessions, today, 8, toDay),
    achievements: evaluateAchievements(sessions, toDay),
  };
}
