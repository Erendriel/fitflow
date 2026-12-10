import { completedThisWeek, streaks, totals, trainingDays, weekDays, weeklyHistory } from './stats';
import { NY, onDays, session } from './test-utils';

describe('totals', () => {
  it.each([
    ['empty history', [], { workouts: 0, totalMinutes: 0, averageMinutes: 0 }],
    [
      'rounds total down, average to nearest',
      [session('2026-12-01T12:00:00Z', { activeSeconds: 1799 }), session('2026-12-02T12:00:00Z', { activeSeconds: 1500 })],
      { workouts: 2, totalMinutes: 54, averageMinutes: 27 },
    ],
    [
      'ignores cancelled sessions',
      [session('2026-12-01T12:00:00Z', { activeSeconds: 600 }), session('2026-12-02T12:00:00Z', { status: 'cancelled', activeSeconds: 6000 })],
      { workouts: 1, totalMinutes: 10, averageMinutes: 10 },
    ],
  ])('%s', (_, sessions, expected) => {
    expect(totals(sessions)).toEqual(expected);
  });
});

describe('trainingDays (America/New_York)', () => {
  it.each([
    ['23:59 local stays on that day', '2026-12-10T04:59:00Z', '2026-12-09'],
    ['00:00 local starts the next day', '2026-12-10T05:00:00Z', '2026-12-10'],
    ['spring-forward night, 01:30 EST', '2026-03-08T06:30:00Z', '2026-03-08'],
    ['spring-forward day, 23:30 EDT', '2026-03-09T03:30:00Z', '2026-03-08'],
    ['fall-back day, 01:30 the second time (EST)', '2026-11-01T06:30:00Z', '2026-11-01'],
  ])('%s', (_, iso, day) => {
    expect(trainingDays([session(iso)], NY)).toEqual([day]);
  });

  it('dedupes days and drops cancelled sessions', () => {
    const sessions = [
      session('2026-12-01T12:00:00Z'),
      session('2026-12-01T20:00:00Z'),
      session('2026-12-02T12:00:00Z', { status: 'cancelled' }),
    ];
    expect(trainingDays(sessions, NY)).toEqual(['2026-12-01']);
  });
});

describe('streaks', () => {
  it.each([
    ['no days', [], '2026-12-09', { current: 0, longest: 0 }],
    ['trained today only', ['2026-12-09'], '2026-12-09', { current: 1, longest: 1 }],
    ['ends yesterday: not broken before the day is over', ['2026-12-07', '2026-12-08'], '2026-12-09', { current: 2, longest: 2 }],
    ['ends two days ago: broken', ['2026-12-06', '2026-12-07'], '2026-12-09', { current: 0, longest: 2 }],
    ['gap resets the run, longest kept', ['2026-11-01', '2026-11-02', '2026-11-03', '2026-12-08', '2026-12-09'], '2026-12-09', { current: 2, longest: 3 }],
    ['across month and year ends', ['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01', { current: 3, longest: 3 }],
    ['across the DST switch', ['2026-03-07', '2026-03-08', '2026-03-09'], '2026-03-09', { current: 3, longest: 3 }],
    ['across the fall-back switch', ['2026-10-31', '2026-11-01', '2026-11-02'], '2026-11-02', { current: 3, longest: 3 }],
  ])('%s', (_, days, today, expected) => {
    expect(streaks(days, today)).toEqual(expected);
  });

  it('counts consecutive local days, not 24-hour gaps, around DST', () => {
    // 23:59 EST on Mar 7, then 00:00 EDT on Mar 9: only 24h apart but two calendar days.
    const days = trainingDays([session('2026-03-08T04:59:00Z'), session('2026-03-09T04:00:00Z')], NY);
    expect(days).toEqual(['2026-03-07', '2026-03-09']);
    expect(streaks(days, '2026-03-09')).toEqual({ current: 1, longest: 1 });
  });
});

describe('weekly activity', () => {
  // Today: Wednesday 2026-12-09 (week starts Monday 2026-12-07).
  const today = '2026-12-09';
  const sessions = [
    ...onDays('2026-12-07', '2026-12-07', '2026-12-09'),
    session('2026-12-08T12:00:00Z', { status: 'cancelled' }),
    session('2026-12-07T04:30:00Z'), // Sunday Dec 6, 23:30 local: previous week
    ...onDays('2026-11-30', '2026-10-19', '2026-10-12'), // last week, 7 weeks ago, 8 weeks ago (outside)
  ];

  it('counts per day of the current week, Monday first', () => {
    expect(weekDays(sessions, today, NY)).toEqual([2, 0, 1, 0, 0, 0, 0]);
    expect(completedThisWeek(sessions, today, NY)).toBe(3);
  });

  it('buckets the last 8 ISO weeks, oldest first', () => {
    const weeks = weeklyHistory(sessions, today, 8, NY);
    expect(weeks.map((w) => w.weekStart)).toEqual([
      '2026-10-19',
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
      '2026-12-07',
    ]);
    expect(weeks.map((w) => w.count)).toEqual([1, 0, 0, 0, 0, 0, 2, 3]);
  });

  it('is all zeros for an empty history', () => {
    expect(weekDays([], today, NY)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(weeklyHistory([], today, 8, NY).every((w) => w.count === 0)).toBe(true);
  });
});
