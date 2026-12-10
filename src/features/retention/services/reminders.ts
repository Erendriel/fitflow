/**
 * Local reminder planner v2. Covers today and the next 6 days assuming no further workouts:
 *   - A day already trained: nothing.
 *   - Missed state (projected mood at reminderTime is angry/gone because a training day was missed):
 *     one "come back" message at reminderTime.
 *   - Training day: one reminder at reminderTime in the coach voice for the mood projected at that time,
 *     plus a "last call" at 20:30 if the projected mood at 21:00 is angry/skeleton. A reminderTime at
 *     or after 20:30 is dropped in favour of the last call.
 *   - Rest day: exactly one gentle tip at 10:00 from REST_TIPS.
 * Quiet hours 21:00–08:00: reminderTime is clamped to 08:00–20:59. Times already past `now` are skipped.
 */
import { addDays, daysBetween, toLocalDay, type DayKey } from '@/core/dates';

import { computeMood, pickLine, type CoachId, type Mood, type MoodInput } from './mood';
import { REST_TIPS } from './rest-tips';
import { isTrainingDay, nextTrainingDay } from './training-days';

export type ReminderKind = 'reminder' | 'last_call' | 'come_back' | 'rest_tip';
export type Reminder = { day: DayKey; at: string; kind: ReminderKind; mood: Mood; title: string; body: string };

export type ReminderInput = MoodInput & {
  coach: CoachId;
  /** User-chosen local 'HH:MM'. */
  reminderTime?: string;
};

export const DEFAULT_REMINDER_TIME = '18:00';
const LAST_CALL = '20:30';
const REST_TIP_AT = '10:00';
const QUIET_END = '08:00';
const LAST_ALLOWED = '20:59';
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const COPY: Record<CoachId, { name: string; lastCall: string[]; comeBack: string; restDay: string }> = {
  bro: {
    name: 'Gymbro',
    comeBack: 'Gymbro needs you back',
    restDay: 'Rest day, bro',
    lastCall: [
      "Last call, bro! At 9 I turn into a skeleton. Save me with one quick session.",
      "I'm getting bony over here. One workout before 9 and I'm good.",
      "Clock's ticking. Skeleton mode loads at 9. Your move.",
    ],
  },
  sis: {
    name: 'Gymsis',
    comeBack: 'Gymsis saved your spot',
    restDay: 'Rest day',
    lastCall: [
      "Last call. At 9 I become a very elegant skeleton. Rather not.",
      'One session before 9 and I keep all my bones. Deal?',
      "I'm fading. Dramatically. A quick workout fixes it.",
    ],
  },
};

/** Zero-padded 'HH:MM' strings compare correctly as text. */
export const clampToAllowedHours = (at: string) => (at < QUIET_END ? QUIET_END : at > LAST_ALLOWED ? LAST_ALLOWED : at);

const atLocal = (day: DayKey, hhmm: string) => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};

const weekdayName = (day: DayKey) => WEEKDAYS[(new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7];

/** Deterministic rest tip for a day; `{nextDay}` becomes the weekday of the next training day. */
export function pickRestTip(coach: CoachId, day: DayKey, trainingDays: readonly number[]): string {
  const tips = REST_TIPS[coach];
  const next = nextTrainingDay(day, trainingDays);
  const tip = tips[daysBetween('2000-01-01', day) % tips.length];
  return tip.replace('{nextDay}', next ? weekdayName(next) : 'Tomorrow');
}

export function planReminders({ coach, reminderTime = DEFAULT_REMINDER_TIME, ...mood }: ReminderInput): Reminder[] {
  const { now, trainingDays, lastWorkoutDay } = mood;
  const at = clampToAllowedHours(reminderTime);
  const today = toLocalDay(now);
  const copy = COPY[coach];
  const out: Reminder[] = [];
  const push = (day: DayKey, time: string, kind: ReminderKind, m: Mood, title: string, body: string) => {
    if (atLocal(day, time) > now) out.push({ day, at: time, kind, mood: m, title, body });
  };

  for (let i = 0; i < 7; i++) {
    const day = addDays(today, i);
    if (day === lastWorkoutDay) continue;
    const seed = daysBetween('2000-01-01', day);
    const atTime = computeMood({ ...mood, now: atLocal(day, at) });

    if (atTime.missedTrainingDays > 0) {
      push(day, at, 'come_back', atTime.mood, copy.comeBack, pickLine(coach, atTime.mood, seed));
    } else if (isTrainingDay(day, trainingDays)) {
      if (at < LAST_CALL) push(day, at, 'reminder', atTime.mood, copy.name, pickLine(coach, atTime.mood, seed));
      const night = computeMood({ ...mood, now: atLocal(day, '21:00') });
      if (night.mood === 'angry' || night.physique === 'skeleton') {
        push(day, LAST_CALL, 'last_call', night.mood, `Last call from ${copy.name}`, copy.lastCall[seed % copy.lastCall.length]);
      }
    } else {
      push(day, REST_TIP_AT, 'rest_tip', atTime.mood, copy.restDay, pickRestTip(coach, day, trainingDays));
    }
  }
  return out;
}
