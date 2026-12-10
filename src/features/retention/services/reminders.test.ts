import { MOOD_LINES } from './mood';
import { clampToAllowedHours, planReminders, type ReminderInput } from './reminders';

// Thursday 2026-12-10; daysPerWeek 3 → expected gap 3.
const base: ReminderInput = {
  coach: 'bro',
  today: '2026-12-10',
  reminderTime: '18:00',
  workedOutToday: false,
  lastWorkoutDay: '2026-12-07',
  firstSeenDay: '2026-01-01',
  daysPerWeek: 3,
  weekCount: 1,
  weekTarget: 3,
  recentMilestoneDay: null,
};
const plan = (over: Partial<ReminderInput> = {}) => planReminders({ ...base, ...over });
const summary = (over: Partial<ReminderInput> = {}) => plan(over).map((r) => `${r.day} ${r.mood}`);

describe('clampToAllowedHours', () => {
  it.each([
    ['06:30', '08:00'],
    ['08:00', '08:00'],
    ['18:00', '18:00'],
    ['20:59', '20:59'],
    ['21:00', '20:59'],
    ['23:45', '20:59'],
  ])('%s → %s', (at, out) => expect(clampToAllowedHours(at)).toBe(out));
});

describe('planReminders', () => {
  it('projects 7 days with no new workouts; next week restarts the count', () => {
    // gap 3 happy, gap 4 chill, Sat needs both remaining days (grumpy rule), Sun bored, Monday onward gap 7-9 grumpy.
    expect(summary()).toEqual([
      '2026-12-12 grumpy',
      '2026-12-13 bored',
      '2026-12-14 grumpy',
      '2026-12-15 grumpy',
      '2026-12-16 grumpy',
    ]);
  });

  it('at most one per day, at the clamped time, in the coach voice', () => {
    const reminders = plan({ coach: 'sis', reminderTime: '22:30' });
    expect(new Set(reminders.map((r) => r.day)).size).toBe(reminders.length);
    for (const r of reminders) {
      expect(r.at).toBe('20:59');
      expect(r.title).toMatch(/^Gymsis/);
      expect(MOOD_LINES.sis[r.mood]).toContain(r.body);
    }
  });

  it('a target that needs every remaining day triggers a grumpy reminder even when the mood is happy', () => {
    // Worked out yesterday (happy), but 4 workouts still needed in 4 days.
    expect(summary({ lastWorkoutDay: '2026-12-09', weekCount: 0, weekTarget: 4 })[0]).toBe('2026-12-10 grumpy');
  });

  it('never schedules today after a workout today, and projects from today', () => {
    const days = plan({ workedOutToday: true, lastWorkoutDay: '2026-12-07', weekCount: 3 }).map((r) => r.day);
    expect(days).not.toContain('2026-12-10');
    // Last workout is now today: gap 5 (bored) is reached on Tuesday.
    expect(days[0]).toBe('2026-12-15');
  });

  it('skips today when the reminder time has passed', () => {
    const atRisk = { lastWorkoutDay: '2026-12-09', weekCount: 0, weekTarget: 4 };
    expect(summary({ ...atRisk, nowTime: '18:00' })).not.toContain('2026-12-10 grumpy');
    expect(summary({ ...atRisk, nowTime: '17:59' })).toContain('2026-12-10 grumpy');
  });

  it('nothing to send for an on-track user who just trained', () => {
    expect(plan({ lastWorkoutDay: '2026-12-10', workedOutToday: true, daysPerWeek: 1, weekTarget: 1, weekCount: 1 })).toEqual([]);
  });
});
