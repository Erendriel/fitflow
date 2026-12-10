/** Planned training days as ISO weekdays: 1 = Monday … 7 = Sunday. */
import { addDays, isoWeekday, type DayKey } from '@/core/dates';

const DEFAULTS: Record<number, number[]> = {
  1: [1],
  2: [2, 5],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 7],
};

/** Spread-out default schedule for a days-per-week goal (clamped to 1–7). */
export const defaultTrainingDays = (daysPerWeek: number) => [...DEFAULTS[Math.min(7, Math.max(1, Math.round(daysPerWeek)))]];

export const isTrainingDay = (day: DayKey, trainingDays: readonly number[]) => trainingDays.includes(isoWeekday(day) + 1);

/** First planned training day strictly after `fromDay`, or null when no days are planned. */
export function nextTrainingDay(fromDay: DayKey, trainingDays: readonly number[]): DayKey | null {
  for (let i = 1; i <= 7; i++) {
    const day = addDays(fromDay, i);
    if (isTrainingDay(day, trainingDays)) return day;
  }
  return null;
}
