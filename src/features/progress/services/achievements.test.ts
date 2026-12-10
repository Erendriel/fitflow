import { addDays } from '@/core/dates';

import { evaluateAchievements, newlyUnlocked, type AchievementCode } from './achievements';
import { computeProgress } from './progress';
import { NY, onDays, session } from './test-utils';

const consecutive = (start: string, count: number) => onDays(...Array.from({ length: count }, (_, i) => addDays(start, i)));
const byCode = (sessions: Parameters<typeof evaluateAchievements>[0]) =>
  Object.fromEntries(evaluateAchievements(sessions, NY).map((a) => [a.code, a])) as Record<
    AchievementCode,
    ReturnType<typeof evaluateAchievements>[number]
  >;

describe('evaluateAchievements', () => {
  it('everything locked with zero progress for an empty history', () => {
    const all = evaluateAchievements([], NY);
    expect(all.map((a) => a.code)).toEqual(['first_step', 'consistency', 'one_week_strong', 'getting_stronger', 'dedicated']);
    expect(all.every((a) => !a.unlocked && a.unlockedAt === null && a.progress.current === 0)).toBe(true);
  });

  it('cancelled sessions never unlock anything', () => {
    const a = byCode([session('2026-12-01T12:00:00Z', { status: 'cancelled' })]);
    expect(a.first_step.unlocked).toBe(false);
  });

  it.each<[string, ReturnType<typeof onDays>, AchievementCode, boolean, string | null, number]>([
    ['first_step on the first completed', onDays('2026-12-01'), 'first_step', true, '2026-12-01T12:00:00.000Z', 1],
    ['consistency needs 3 distinct days', onDays('2026-12-01', '2026-12-01', '2026-12-02'), 'consistency', false, null, 2],
    ['consistency on the 3rd distinct day', onDays('2026-12-01', '2026-12-01', '2026-12-02', '2026-12-05'), 'consistency', true, '2026-12-05T12:00:00.000Z', 3],
    ['one_week_strong locked at a 6-day run', consecutive('2026-12-01', 6), 'one_week_strong', false, null, 6],
    ['one_week_strong on the 7th consecutive day', consecutive('2026-12-01', 8), 'one_week_strong', true, '2026-12-07T12:00:00.000Z', 7],
    ['one_week_strong across the DST switch', consecutive('2026-03-04', 7), 'one_week_strong', true, '2026-03-10T12:00:00.000Z', 7],
    ['getting_stronger progress 6/10', consecutive('2026-01-01', 6), 'getting_stronger', false, null, 6],
    ['getting_stronger on the 10th workout', consecutive('2026-01-01', 12), 'getting_stronger', true, '2026-01-10T12:00:00.000Z', 10],
    ['dedicated on the 25th workout', consecutive('2026-01-01', 25), 'dedicated', true, '2026-01-25T12:00:00.000Z', 25],
  ])('%s', (_, sessions, code, unlocked, unlockedAt, current) => {
    const a = byCode(sessions)[code];
    expect(a).toMatchObject({ unlocked, unlockedAt, progress: { current } });
  });

  it('keeps the unlock of a past 7-day run after the streak breaks', () => {
    const a = byCode([...consecutive('2026-11-01', 7), ...onDays('2026-12-01')]);
    expect(a.one_week_strong).toMatchObject({ unlocked: true, unlockedAt: '2026-11-07T12:00:00.000Z' });
  });

  it('does not depend on input order (repository returns newest first)', () => {
    const sessions = consecutive('2026-01-01', 10);
    expect(evaluateAchievements([...sessions].reverse(), NY)).toEqual(evaluateAchievements(sessions, NY));
  });
});

describe('newlyUnlocked', () => {
  it('reports what the latest session unlocked', () => {
    const history = consecutive('2026-01-01', 9);
    const latest = session('2026-01-10T12:00:00.000Z');
    const unlocked = newlyUnlocked(evaluateAchievements(history, NY), evaluateAchievements([...history, latest], NY));
    // one_week_strong was already unlocked on day 7, so only the 10-workout badge is new.
    expect(unlocked.map((a) => a.code)).toEqual(['getting_stronger']);
  });

  it('reports first_step and nothing else on the very first workout', () => {
    expect(newlyUnlocked(evaluateAchievements([], NY), evaluateAchievements(onDays('2026-12-01'), NY)).map((a) => a.code)).toEqual([
      'first_step',
    ]);
  });

  it('is empty when nothing changed', () => {
    const a = evaluateAchievements(onDays('2026-12-01'), NY);
    expect(newlyUnlocked(a, a)).toEqual([]);
  });
});

describe('computeProgress', () => {
  it('derives the weekly goal from the target', () => {
    const now = new Date('2026-12-09T15:00:00Z');
    const sessions = onDays('2026-12-07', '2026-12-08', '2026-12-09');
    const stats = computeProgress(sessions, { now, target: 4, toDay: NY });
    expect(stats.today).toBe('2026-12-09');
    expect(stats.week).toMatchObject({ count: 3, target: 4, progress: 0.75 });
    expect(stats.streak).toEqual({ current: 3, longest: 3 });
    expect(computeProgress(sessions, { now, target: 2, toDay: NY }).week.progress).toBe(1);
    expect(computeProgress(sessions, { now, target: null, toDay: NY }).week.progress).toBe(0);
  });
});
