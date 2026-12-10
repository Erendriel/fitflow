import { addDays, daysBetween, startOfIsoWeekDay, toLocalDay, type DayKey } from '@/core/dates';
import type { StoredSession } from '@/infrastructure/repositories/session-repository';

export type ProgressSession = Pick<StoredSession, 'id' | 'status' | 'startedAt' | 'activeSeconds'>;

/** Maps a session instant to its calendar day. Defaults to the device's local zone; tests inject a fixed zone. */
export type ToDay = (iso: string) => DayKey;

export const isCompleted = <S extends ProgressSession>(s: S) => s.status === 'completed';

/** Completed sessions only, oldest first. Cancelled ones never count toward stats, streaks or achievements. */
export function completedChronological<S extends ProgressSession>(sessions: readonly S[]): S[] {
  return sessions.filter(isCompleted).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
}

export function totals(sessions: readonly ProgressSession[]) {
  const done = sessions.filter(isCompleted);
  const seconds = done.reduce((sum, s) => sum + s.activeSeconds, 0);
  return {
    workouts: done.length,
    totalMinutes: Math.floor(seconds / 60),
    averageMinutes: done.length ? Math.round(seconds / done.length / 60) : 0,
  };
}

/** Distinct training days, ascending. */
export function trainingDays(sessions: readonly ProgressSession[], toDay: ToDay = toLocalDay): DayKey[] {
  return [...new Set(sessions.filter(isCompleted).map((s) => toDay(s.startedAt)))].sort();
}

/**
 * Current streak: consecutive training days ending today, or yesterday when nothing is logged
 * yet today (the day isn't over, so the streak isn't broken). Longest: the best run ever.
 */
export function streaks(days: readonly DayKey[], today: DayKey) {
  let longest = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = i > 0 && daysBetween(days[i - 1], day) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });

  const set = new Set(days);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest };
}

/** Completed workouts in the ISO week (Monday start) containing `today`. */
export function completedThisWeek(sessions: readonly ProgressSession[], today: DayKey, toDay: ToDay = toLocalDay) {
  return weekDays(sessions, today, toDay).reduce((a, b) => a + b, 0);
}

/** Completed workouts per day of the current week, Monday first (7 entries). */
export function weekDays(sessions: readonly ProgressSession[], today: DayKey, toDay: ToDay = toLocalDay): number[] {
  const monday = startOfIsoWeekDay(today);
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const s of sessions) {
    if (!isCompleted(s)) continue;
    const offset = daysBetween(monday, toDay(s.startedAt));
    if (offset >= 0 && offset < 7) counts[offset]++;
  }
  return counts;
}

/** Completed workouts per ISO week for the last `weeks` weeks, oldest first; the last entry is this week. */
export function weeklyHistory(
  sessions: readonly ProgressSession[],
  today: DayKey,
  weeks = 8,
  toDay: ToDay = toLocalDay,
): { weekStart: DayKey; count: number }[] {
  const thisMonday = startOfIsoWeekDay(today);
  const buckets = Array.from({ length: weeks }, (_, i) => ({ weekStart: addDays(thisMonday, -7 * (weeks - 1 - i)), count: 0 }));
  for (const s of sessions) {
    if (!isCompleted(s)) continue;
    const index = weeks - 1 - Math.floor(daysBetween(startOfIsoWeekDay(toDay(s.startedAt)), thisMonday) / 7);
    if (index >= 0 && index < weeks) buckets[index].count++;
  }
  return buckets;
}
