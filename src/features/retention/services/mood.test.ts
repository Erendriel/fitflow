import { computeMood, MOOD_LINES, MOODS, nextMoodChangeAt, pickLine, type CoachId, type MoodInput } from './mood';

/** Local wall-clock time, independent of the machine's zone. */
const at = (day: string, h = 10, min = 0) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, h, min);
};

// 2026-12-10 is a Thursday. Plan: Mon, Wed, Fri.
const base: Omit<MoodInput, 'now'> = {
  lastWorkoutDay: '2026-12-09',
  firstSeenDay: '2026-01-01',
  trainingDays: [1, 3, 5],
  comebackRepairedRecently: false,
  streak: 0,
};
const mood = (now: Date, over: Partial<MoodInput> = {}) => computeMood({ ...base, ...over, now });
const brief = (now: Date, over: Partial<MoodInput> = {}) => {
  const r = mood(now, over);
  return `${r.mood}/${r.physique}/${r.missedTrainingDays}`;
};

describe('computeMood', () => {
  describe('worked out today', () => {
    it.each<[string, Partial<MoodInput>, string]>([
      ['fit by default', {}, 'hyped/fit/0'],
      ['buff at streak 4', { streak: 4 }, 'hyped/buff/0'],
      ['fit at streak 3', { streak: 3 }, 'hyped/fit/0'],
      ['buff after a repaired comeback', { comebackRepairedRecently: true }, 'hyped/buff/0'],
      ['even late at night and after missed days', { firstSeenDay: '2026-11-01' }, 'hyped/fit/0'],
    ])('%s', (_, over, expected) => {
      expect(brief(at('2026-12-11', 23), { lastWorkoutDay: '2026-12-11', ...over })).toBe(expected);
    });
  });

  it.each([
    ['11:59', 11, 59, 'happy/fit/0'],
    ['12:00', 12, 0, 'chill/fit/0'],
    ['15:59', 15, 59, 'chill/fit/0'],
    ['16:00', 16, 0, 'bored/lean/0'],
    ['18:59', 18, 59, 'bored/lean/0'],
    ['19:00', 19, 0, 'grumpy/skinny/0'],
    ['20:59', 20, 59, 'grumpy/skinny/0'],
    ['21:00', 21, 0, 'angry/skeleton/0'],
    ['23:59', 23, 59, 'angry/skeleton/0'],
    ['00:00', 0, 0, 'happy/fit/0'],
  ])('training day decays by hour: %s', (_, h, min, expected) => {
    // Friday, last workout Wednesday; Thursday is a rest day so nothing is missed.
    expect(brief(at('2026-12-11', h, min))).toBe(expected);
  });

  it.each<[string, string, Partial<MoodInput>, string]>([
    ['rest day after training yesterday: proud, even at night', '2026-12-10T22', {}, 'proud/fit/0'],
    ['rest day otherwise: chill', '2026-12-10T10', { trainingDays: [1], lastWorkoutDay: '2026-12-07' }, 'chill/fit/0'],
    ['one missed training day: angry all day (morning)', '2026-12-12T08', {}, 'angry/skeleton/1'],
    ['one missed training day: angry all day (evening)', '2026-12-12T23', {}, 'angry/skeleton/1'],
    ['missed counts across the weekend; today is not missed yet', '2026-12-14T09', {}, 'angry/skeleton/1'],
    ['two missed training days: gone', '2026-12-15T09', {}, 'gone/null/2'],
    ['rest days in between never count', '2026-12-18T09', { lastWorkoutDay: '2026-12-11', trainingDays: [5] }, 'happy/fit/0'],
    ['across the year boundary: one missed', '2027-01-02T09', { lastWorkoutDay: '2026-12-25', trainingDays: [5] }, 'angry/skeleton/1'],
    ['across the year boundary: two missed', '2027-01-09T09', { lastWorkoutDay: '2026-12-25', trainingDays: [5] }, 'gone/null/2'],
    ['never before firstSeenDay', '2026-12-11T10', { lastWorkoutDay: '2026-11-01', firstSeenDay: '2026-12-09', trainingDays: [1, 2, 3, 4, 5, 6, 7] }, 'angry/skeleton/1'],
  ])('%s', (_, when, over, expected) => {
    const [day, h] = when.split('T');
    expect(brief(at(day, Number(h)), over)).toBe(expected);
  });

  describe('new user (no workouts, trains daily, first seen Wednesday)', () => {
    const fresh = { lastWorkoutDay: null, firstSeenDay: '2026-12-09', trainingDays: [1, 2, 3, 4, 5, 6, 7] };
    it.each([
      ['first day', '2026-12-09', 'happy/fit/0'],
      ['grace day', '2026-12-10', 'happy/fit/0'],
      ['day 2: the grace day is never counted', '2026-12-11', 'happy/fit/0'],
      ['day 3: first counted miss', '2026-12-12', 'angry/skeleton/1'],
      ['day 4: gone', '2026-12-13', 'gone/null/2'],
    ])('%s', (_, day, expected) => expect(brief(at(day, 9), fresh)).toBe(expected));
  });
});

describe('nextMoodChangeAt', () => {
  it.each<[string, Date, Partial<MoodInput>, Date | null]>([
    ['morning → noon', at('2026-12-11', 10), {}, at('2026-12-11', 12)],
    ['exactly on a boundary → the next one', at('2026-12-11', 12), {}, at('2026-12-11', 16)],
    ['evening → 21:00', at('2026-12-11', 20, 15), {}, at('2026-12-11', 21)],
    // Angry tonight, angry (one miss) all weekend and Monday, gone on Tuesday.
    ['night → the day it gets worse', at('2026-12-11', 21, 30), {}, at('2026-12-15', 0)],
    ['hyped → midnight (proud on a rest day)', at('2026-12-11', 9), { lastWorkoutDay: '2026-12-11' }, at('2026-12-12', 0)],
    ['gone never changes', at('2026-12-15', 9), {}, null],
  ])('%s', (_, now, over, expected) => {
    expect(nextMoodChangeAt(now, { ...base, ...over })).toEqual(expected);
  });
});

// Mood reads local wall-clock hours (getHours) and local calendar days, so DST days behave like any other.
// shortcut: runs in the machine's zone (jest sets no TZ and runtime TZ switches don't apply here); add TZ to the jest config to pin it.
describe('DST days', () => {
  it('uses local wall-clock hours on the spring-forward day', () => {
    const noon = at('2026-03-08', 12);
    const sunday = { ...base, trainingDays: [7], lastWorkoutDay: '2026-03-01' };
    expect(computeMood({ ...sunday, now: at('2026-03-08', 11, 59) }).mood).toBe('happy');
    expect(computeMood({ ...sunday, now: noon }).mood).toBe('chill');
    expect(nextMoodChangeAt(at('2026-03-08', 1, 30), sunday)).toEqual(noon);
  });

  it('counts calendar days across the fall-back week', () => {
    // Sunday 2026-11-01 is the 25-hour day; it is the one missed training day.
    expect(computeMood({ ...base, trainingDays: [7], lastWorkoutDay: '2026-10-25', now: at('2026-11-02', 9) }).missedTrainingDays).toBe(1);
  });
});

describe('MOOD_LINES / pickLine', () => {
  const coaches: CoachId[] = ['bro', 'sis'];

  it.each(coaches)('%s has 4–6 unique lines for every mood, including gone', (coach) => {
    for (const m of MOODS) {
      const lines = MOOD_LINES[coach][m];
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
    expect(pickLine('bro', 'gone', 0)).toBe(MOOD_LINES.bro.gone[0]);
  });
});
