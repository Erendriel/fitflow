import { NY, onDays, session } from '@/features/progress/services/test-utils';

import { computeWeeklyStreak, type ShieldEvent, type WeeklyStreakInput } from './weekly-streak';

// 2026-12-10 is a Thursday; Mondays: Nov 9, 16, 23, 30, Dec 7.
const TODAY = '2026-12-10';
/** `n` completed sessions on the given day. */
const times = (day: string, n: number) => onDays(...Array<string>(n).fill(day));
const run = (over: Partial<WeeklyStreakInput>) =>
  computeWeeklyStreak({ sessions: [], target: 2, today: TODAY, toDay: NY, ...over });
const states = (r: ReturnType<typeof run>) => r.weeks.map((w) => `${w.weekStart}:${w.state}`);

describe('computeWeeklyStreak', () => {
  it('no sessions: only the current week, in progress', () => {
    expect(run({})).toEqual({
      current: 0,
      best: 0,
      weeks: [{ weekStart: '2026-12-07', count: 0, target: 2, state: 'in_progress' }],
      comeback: null,
      shieldsHeld: 0,
    });
  });

  it('chains hit weeks; an unfinished current week neither adds nor breaks', () => {
    const r = run({ sessions: [...times('2026-11-16', 2), ...times('2026-11-24', 3), ...times('2026-12-06', 2), ...times('2026-12-08', 1)] });
    expect(states(r)).toEqual(['2026-11-16:hit', '2026-11-23:hit', '2026-11-30:hit', '2026-12-07:in_progress']);
    expect([r.current, r.best]).toEqual([3, 3]);
  });

  it('the current week adds once hit', () => {
    const r = run({ sessions: [...times('2026-11-30', 2), ...times('2026-12-07', 2)] });
    expect([r.current, r.best, r.weeks[1].state]).toEqual([2, 2, 'hit']);
  });

  it('a missed week with no shield opens a comeback in the current week', () => {
    const r = run({ sessions: [...times('2026-11-23', 2), ...times('2026-12-08', 1)] });
    expect(states(r)).toEqual(['2026-11-23:hit', '2026-11-30:missed', '2026-12-07:in_progress']);
    expect(r.current).toBe(1);
    expect(r.comeback).toEqual({ missedWeek: '2026-11-30', needed: 3, done: 1, daysLeft: 4 });
  });

  it('meeting target but not target + 1 keeps the comeback open', () => {
    const r = run({ sessions: [...times('2026-11-23', 2), ...times('2026-12-08', 2)] });
    expect(r.weeks[2].state).toBe('in_progress');
    expect(r.comeback?.done).toBe(2);
    expect(r.current).toBe(1);
  });

  it('comeback completed in the current week repairs the missed week', () => {
    const r = run({ sessions: [...times('2026-11-23', 2), ...times('2026-12-08', 3)] });
    expect(states(r)).toEqual(['2026-11-23:hit', '2026-11-30:repaired', '2026-12-07:hit']);
    expect([r.current, r.comeback]).toEqual([2, null]);
  });

  it('repair in a past week continues the chain', () => {
    const r = run({ sessions: [...times('2026-11-16', 2), ...times('2026-11-30', 3)] });
    expect(states(r)).toEqual(['2026-11-16:hit', '2026-11-23:repaired', '2026-11-30:hit', '2026-12-07:in_progress']);
    expect([r.current, r.best, r.comeback]).toEqual([2, 2, null]);
  });

  it('failed repair resets; the repair week can still start a new run if it hit its own target', () => {
    const r = run({ sessions: [...times('2026-11-09', 2), ...times('2026-11-16', 2), ...times('2026-11-30', 2)] });
    expect(states(r)).toEqual(['2026-11-09:hit', '2026-11-16:hit', '2026-11-23:missed', '2026-11-30:hit', '2026-12-07:in_progress']);
    expect([r.current, r.best]).toEqual([1, 2]);
  });

  it('failed repair below target: streak 0, and the next miss opens nothing', () => {
    const r = run({ sessions: [...times('2026-11-16', 2), ...times('2026-11-30', 1)], shieldEvents: [{ weekStart: '2026-12-07', kind: 'bought' }] });
    expect(states(r)).toEqual(['2026-11-16:hit', '2026-11-23:missed', '2026-11-30:missed', '2026-12-07:in_progress']);
    expect([r.current, r.best, r.comeback, r.shieldsHeld]).toEqual([0, 1, null, 1]);
  });

  describe('shields', () => {
    const sessions = [...times('2026-11-16', 2), ...times('2026-11-30', 2)];

    it('a held shield protects the miss (simulated before the server consumes it)', () => {
      const r = run({ sessions, shieldEvents: [{ weekStart: '2026-11-09', kind: 'bought' }] });
      expect(states(r)).toEqual(['2026-11-16:hit', '2026-11-23:protected', '2026-11-30:hit', '2026-12-07:in_progress']);
      expect([r.current, r.shieldsHeld]).toEqual([2, 0]);
    });

    it('a server consumed event is the same shield, not a second one', () => {
      const events: ShieldEvent[] = [
        { weekStart: '2026-11-09', kind: 'bought' },
        { weekStart: '2026-11-16', kind: 'bought' },
        { weekStart: '2026-11-23', kind: 'consumed' },
      ];
      const r = run({ sessions, shieldEvents: events });
      expect([r.weeks[1].state, r.current, r.shieldsHeld]).toEqual(['protected', 2, 1]);
    });

    it('a shield bought during the missed week still protects it', () => {
      const r = run({ sessions, shieldEvents: [{ weekStart: '2026-11-23', kind: 'bought' }] });
      expect(r.weeks[1].state).toBe('protected');
    });

    it('a shield bought after the miss does not', () => {
      const r = run({ sessions, shieldEvents: [{ weekStart: '2026-11-30', kind: 'bought' }] });
      expect([r.weeks[1].state, r.weeks[2].state, r.shieldsHeld]).toEqual(['missed', 'hit', 1]);
    });

    it('holds at most 2', () => {
      const bought: ShieldEvent = { weekStart: '2026-11-09', kind: 'bought' };
      expect(run({ shieldEvents: [bought, bought, bought] }).shieldsHeld).toBe(2);
    });

    it('is not spent when there is no streak to save', () => {
      const r = run({ sessions: times('2026-11-23', 1), shieldEvents: [{ weekStart: '2026-11-09', kind: 'bought' }] });
      expect([r.weeks[0].state, r.shieldsHeld]).toEqual(['missed', 1]);
    });

    it('server consumption on a week that late-synced sessions made hit still spends the shield', () => {
      const r = run({
        sessions: times('2026-11-30', 2),
        shieldEvents: [{ weekStart: '2026-11-09', kind: 'bought' }, { weekStart: '2026-11-30', kind: 'consumed' }],
      });
      expect([r.weeks[0].state, r.shieldsHeld]).toEqual(['hit', 0]);
    });

    it('ignores future purchases', () => {
      expect(run({ shieldEvents: [{ weekStart: '2026-12-14', kind: 'bought' }] }).shieldsHeld).toBe(0);
    });
  });

  it('uses per-week target overrides, including for the repair requirement', () => {
    const r = run({
      target: 3,
      targetOverrides: { '2026-11-23': 1, '2026-12-07': 1 },
      sessions: [...times('2026-11-23', 1), ...times('2026-12-08', 2)],
    });
    expect(r.weeks.map((w) => w.target)).toEqual([1, 3, 1]);
    expect(states(r)).toEqual(['2026-11-23:hit', '2026-11-30:repaired', '2026-12-07:hit']);
  });

  it('ignores cancelled and future sessions', () => {
    const r = run({ sessions: [...times('2026-12-07', 1), session('2026-12-08T12:00:00Z', { status: 'cancelled' }), ...times('2026-12-11', 1)] });
    expect(r.weeks).toEqual([{ weekStart: '2026-12-07', count: 1, target: 2, state: 'in_progress' }]);
  });

  it('crosses the year boundary (ISO week starting Mon 2026-12-28)', () => {
    const r = run({ today: '2027-01-06', sessions: [...times('2026-12-31', 1), ...times('2027-01-01', 1), ...times('2027-01-05', 2)] });
    expect(states(r)).toEqual(['2026-12-28:hit', '2027-01-04:hit']);
    expect(r.current).toBe(2);
  });

  it.each([
    ['fall-back Sunday 23:30 EST stays in its week', '2026-11-02T04:30:00Z', '2026-10-26'],
    ['fall-back Monday 00:30 EST starts the next week', '2026-11-02T05:30:00Z', '2026-11-02'],
    ['spring-forward Sunday 23:30 EDT stays in its week', '2026-03-09T03:30:00Z', '2026-03-02'],
  ])('DST: %s', (_, iso, weekStart) => {
    const r = run({ today: '2026-11-04', sessions: [session(iso)] });
    expect(r.weeks[0].weekStart).toBe(weekStart);
  });
});
