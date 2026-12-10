/**
 * Local reminder planner (docs/product/v2-plan.md §10, Notifications). Projects the mood for today and the
 * next 6 days assuming no further workouts, and returns at most one reminder per day, only when the
 * projected mood is bored or worse or the weekly target needs every remaining day (the grumpy rule).
 * Times are clamped out of quiet hours (21:00–08:00). Today is skipped if a workout was done today or
 * if the reminder time has already passed (`nowTime`).
 */
import { addDays, daysBetween, startOfIsoWeekDay, type DayKey } from '@/core/dates';

import { computeMood, MOODS, pickLine, targetOutlook, type CoachId, type Mood, type MoodInput } from './mood';

export type Reminder = { day: DayKey; at: string; mood: Mood; title: string; body: string };

export type ReminderInput = Omit<MoodInput, 'today'> & {
  coach: CoachId;
  today: DayKey;
  /** User-chosen 'HH:MM'. */
  reminderTime: string;
  /** Current local 'HH:MM'; today is skipped when the reminder time is not after it. */
  nowTime?: string;
  workedOutToday: boolean;
};

const QUIET_END = '08:00';
const LAST_ALLOWED = '20:59';
const RANK = (m: Mood) => MOODS.indexOf(m);

type ReminderMood = Extract<Mood, 'bored' | 'grumpy' | 'angry'>;

const TITLES: Record<CoachId, Record<ReminderMood, string>> = {
  bro: { bored: 'Gymbro is bored', grumpy: 'Gymbro is getting grumpy', angry: 'Gymbro is losing it' },
  sis: { bored: 'Gymsis is bored', grumpy: 'Gymsis has notes', angry: 'Gymsis is officially dramatic' },
};

/** Zero-padded 'HH:MM' strings compare correctly as text. */
export const clampToAllowedHours = (at: string) => (at < QUIET_END ? QUIET_END : at > LAST_ALLOWED ? LAST_ALLOWED : at);

export function planReminders(input: ReminderInput): Reminder[] {
  const { coach, today, reminderTime, nowTime, workedOutToday, weekCount, ...mood } = input;
  const at = clampToAllowedHours(reminderTime);
  const reminders: Reminder[] = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(today, i);
    if (i === 0 && (workedOutToday || (nowTime !== undefined && at <= nowTime))) continue;
    // No further workouts assumed: this week's count stays, later weeks start at 0.
    const count = startOfIsoWeekDay(day) === startOfIsoWeekDay(today) ? weekCount : 0;
    const lastWorkoutDay = workedOutToday ? today : mood.lastWorkoutDay;
    const projected = computeMood({ ...mood, lastWorkoutDay, today: day, weekCount: count });
    const atRisk = targetOutlook(day, count, mood.weekTarget).needsEveryDay;
    const effective = atRisk && RANK(projected) < RANK('grumpy') ? 'grumpy' : projected;
    if (RANK(effective) < RANK('bored')) continue;
    const seed = daysBetween('2000-01-01', day);
    // Cast is safe: `effective` ranked bored or worse just above.
    const title = TITLES[coach][effective as ReminderMood];
    reminders.push({ day, at, mood: effective, title, body: pickLine(coach, effective, seed) });
  }
  return reminders;
}
