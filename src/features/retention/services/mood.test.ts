import { computeMood, expectedGap, MOOD_LINES, MOODS, pickLine, type CoachId, type MoodInput } from './mood';

// Thursday: 4 days left in the week including today. daysPerWeek 3 → expected gap 3.
const TODAY = '2026-12-10';
const base: MoodInput = {
  lastWorkoutDay: '2026-12-07',
  firstSeenDay: '2026-01-01',
  today: TODAY,
  daysPerWeek: 3,
  weekCount: 0,
  weekTarget: 3,
  recentMilestoneDay: null,
};

describe('expectedGap', () => {
  it.each([
    [1, 7],
    [2, 4],
    [3, 3],
    [4, 2],
    [6, 2],
    [7, 1],
    [0, 7],
    [9, 1],
  ])('%i days/week → %i', (dpw, gap) => expect(expectedGap(dpw)).toBe(gap));
});

describe('computeMood', () => {
  it.each<[string, Partial<MoodInput>, string]>([
    ['workout today', { lastWorkoutDay: TODAY, recentMilestoneDay: TODAY }, 'hyped'],
    ['milestone 2 days ago', { lastWorkoutDay: '2026-11-01', recentMilestoneDay: '2026-12-08' }, 'proud'],
    ['milestone 3 days ago no longer counts', { lastWorkoutDay: '2026-11-01', recentMilestoneDay: '2026-12-07' }, 'angry'],
    ['gap == E', { lastWorkoutDay: '2026-12-07' }, 'happy'],
    ['gap E + 1, target reachable', { lastWorkoutDay: '2026-12-06' }, 'chill'],
    ['gap E + 1, target unreachable skips chill', { lastWorkoutDay: '2026-12-06', weekTarget: 5 }, 'bored'],
    ['gap 2E', { lastWorkoutDay: '2026-12-04' }, 'bored'],
    ['gap 2E + 1', { lastWorkoutDay: '2026-12-03' }, 'grumpy'],
    ['gap 3E', { lastWorkoutDay: '2026-12-01' }, 'grumpy'],
    ['gap 3E + 1', { lastWorkoutDay: '2026-11-30' }, 'angry'],
    ['gap 3E + 1 but target needs every remaining day', { lastWorkoutDay: '2026-11-30', weekTarget: 5, weekCount: 1 }, 'grumpy'],
    ['gap 3E + 1 and target unreachable', { lastWorkoutDay: '2026-11-30', weekTarget: 5 }, 'angry'],
    ['first match wins: happy even if the target needs every day', { lastWorkoutDay: '2026-12-09', weekTarget: 4 }, 'happy'],
    ['target already met: need 0 is never "every day"', { lastWorkoutDay: '2026-11-30', weekCount: 3 }, 'angry'],
    ['Sunday: 1 day left, need 1 → every remaining day', { today: '2026-12-13', lastWorkoutDay: '2026-11-30', weekCount: 2 }, 'grumpy'],
    ['new user, day 0', { lastWorkoutDay: null, firstSeenDay: TODAY }, 'happy'],
    ['new user, day 2', { lastWorkoutDay: null, firstSeenDay: '2026-12-08' }, 'happy'],
    ['new user, day 4 → rules from firstSeenDay (gap E + 1)', { lastWorkoutDay: null, firstSeenDay: '2026-12-06' }, 'chill'],
    ['new user, day 7 → rules from firstSeenDay', { lastWorkoutDay: null, firstSeenDay: '2026-12-03' }, 'grumpy'],
    ['daily trainer (E 1): gap 2, reachable', { daysPerWeek: 7, lastWorkoutDay: '2026-12-08' }, 'chill'],
    ['daily trainer (E 1): gap 3', { daysPerWeek: 7, lastWorkoutDay: '2026-12-07' }, 'grumpy'],
  ])('%s', (_, over, mood) => {
    expect(computeMood({ ...base, ...over })).toBe(mood);
  });
});

describe('MOOD_LINES / pickLine', () => {
  const coaches: CoachId[] = ['bro', 'sis'];

  it.each(coaches)('%s has 4–6 unique lines per mood', (coach) => {
    for (const mood of MOODS) {
      const lines = MOOD_LINES[coach][mood];
      expect(lines.length).toBeGreaterThanOrEqual(4);
      expect(lines.length).toBeLessThanOrEqual(6);
      expect(new Set(lines).size).toBe(lines.length);
    }
  });

  it('is deterministic and wraps any integer seed', () => {
    const lines = MOOD_LINES.sis.bored;
    expect(pickLine('sis', 'bored', 9)).toBe(pickLine('sis', 'bored', 9));
    expect(pickLine('sis', 'bored', lines.length + 1)).toBe(lines[1]);
    expect(pickLine('sis', 'bored', -1)).toBe(lines[1]);
    expect(pickLine('bro', 'angry', 0)).toBe(MOOD_LINES.bro.angry[0]);
  });
});
