import { MOOD_LINES } from './mood';
import { clampToAllowedHours, pickRestTip, planReminders, type ReminderInput } from './reminders';
import { REST_TIPS } from './rest-tips';

const at = (day: string, h: number, min = 0) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, h, min);
};

// Thursday 2026-12-10, 07:00. Plan: Mon, Wed, Fri. Last workout Wednesday.
const base: ReminderInput = {
  coach: 'bro',
  now: at('2026-12-10', 7),
  lastWorkoutDay: '2026-12-09',
  firstSeenDay: '2026-01-01',
  trainingDays: [1, 3, 5],
  comebackRepairedRecently: false,
  streak: 0,
};
const plan = (over: Partial<ReminderInput> = {}) => planReminders({ ...base, ...over });
const summary = (over: Partial<ReminderInput> = {}) => plan(over).map((r) => `${r.day} ${r.at} ${r.kind} ${r.mood}`);

describe('clampToAllowedHours', () => {
  it.each([
    ['06:30', '08:00'],
    ['08:00', '08:00'],
    ['18:00', '18:00'],
    ['20:59', '20:59'],
    ['21:00', '20:59'],
    ['23:45', '20:59'],
  ])('%s → %s', (time, out) => expect(clampToAllowedHours(time)).toBe(out));
});

describe('planReminders', () => {
  it('plans the week assuming no workouts', () => {
    expect(summary()).toEqual([
      '2026-12-10 10:00 rest_tip proud', // rest day after Wednesday's workout
      '2026-12-11 18:00 reminder bored', // training day, 16–19 is bored
      '2026-12-11 20:30 last_call angry',
      '2026-12-12 18:00 come_back angry', // Friday missed
      '2026-12-13 18:00 come_back angry',
      '2026-12-14 18:00 come_back angry', // Monday itself is not missed yet
      '2026-12-15 18:00 come_back gone',
      '2026-12-16 18:00 come_back gone',
    ]);
  });

  it('never more than 2 per day, and nothing in quiet hours except the 20:30 last call', () => {
    for (const reminderTime of ['06:00', '12:00', '20:00', '23:00']) {
      const reminders = plan({ reminderTime });
      const perDay = new Map<string, number>();
      for (const r of reminders) {
        perDay.set(r.day, (perDay.get(r.day) ?? 0) + 1);
        expect(r.at >= '08:00' && r.at < '21:00').toBe(true);
      }
      expect(Math.max(...perDay.values())).toBeLessThanOrEqual(2);
    }
  });

  it('nothing on a day already trained', () => {
    const days = plan({ lastWorkoutDay: '2026-12-10' }).map((r) => r.day);
    expect(days).not.toContain('2026-12-10');
  });

  it('skips times already past today', () => {
    expect(summary({ now: at('2026-12-11', 19) }).slice(0, 2)).toEqual([
      '2026-12-11 20:30 last_call angry',
      '2026-12-12 18:00 come_back angry',
    ]);
  });

  it('projects the mood at the reminder time', () => {
    expect(summary({ reminderTime: '07:00' })[1]).toBe('2026-12-11 08:00 reminder happy');
    expect(summary({ reminderTime: '19:30' })[1]).toBe('2026-12-11 19:30 reminder grumpy');
  });

  it('a late reminder time folds into the last call on training days', () => {
    const friday = plan({ reminderTime: '22:00' }).filter((r) => r.day === '2026-12-11');
    expect(friday.map((r) => `${r.at} ${r.kind}`)).toEqual(['20:30 last_call']);
  });

  it('uses the coach voice', () => {
    const reminders = plan({ coach: 'sis' });
    const reminder = reminders.find((r) => r.kind === 'reminder')!;
    expect(reminder.title).toBe('Gymsis');
    expect(MOOD_LINES.sis.bored).toContain(reminder.body);
    expect(reminders.find((r) => r.kind === 'last_call')!.body).toMatch(/skeleton|bones|fading/);
    const comeBack = reminders.find((r) => r.kind === 'come_back' && r.mood === 'gone')!;
    expect(MOOD_LINES.sis.gone).toContain(comeBack.body);
  });

  it('new user grace: no come-back messages in the first days', () => {
    const fresh = { lastWorkoutDay: null, firstSeenDay: '2026-12-10', trainingDays: [1, 2, 3, 4, 5, 6, 7] };
    expect(summary(fresh).slice(0, 4)).toEqual([
      '2026-12-10 18:00 reminder bored',
      '2026-12-10 20:30 last_call angry',
      '2026-12-11 18:00 reminder bored',
      '2026-12-11 20:30 last_call angry',
    ]);
    expect(summary(fresh)[4]).toBe('2026-12-12 18:00 reminder bored');
    expect(summary(fresh)[6]).toBe('2026-12-13 18:00 come_back angry');
  });
});

describe('REST_TIPS / pickRestTip', () => {
  it.each(['bro', 'sis'] as const)('%s has at least 12 unique tips', (coach) => {
    expect(REST_TIPS[coach].length).toBeGreaterThanOrEqual(12);
    expect(new Set(REST_TIPS[coach]).size).toBe(REST_TIPS[coach].length);
  });

  it('is deterministic per day and fills {nextDay} with the next training weekday', () => {
    const days = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`).filter((d) => d !== '2026-12-04' && d !== '2026-12-11');
    for (const day of days) {
      const tip = pickRestTip('bro', day, [5]);
      expect(tip).toBe(pickRestTip('bro', day, [5]));
      expect(tip).not.toContain('{');
    }
    const withPlaceholder = days.map((d) => pickRestTip('bro', d, [5])).filter((t) => t.includes('Friday'));
    expect(withPlaceholder.length).toBeGreaterThan(0);
  });
});
