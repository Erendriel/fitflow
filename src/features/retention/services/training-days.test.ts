import { defaultTrainingDays, isTrainingDay, nextTrainingDay } from './training-days';

describe('defaultTrainingDays', () => {
  it.each([
    [1, [1]],
    [2, [2, 5]],
    [3, [1, 3, 5]],
    [4, [1, 2, 4, 5]],
    [5, [1, 2, 3, 4, 5]],
    [6, [1, 2, 3, 4, 5, 6]],
    [7, [1, 2, 3, 4, 5, 6, 7]],
    [0, [1]],
    [9, [1, 2, 3, 4, 5, 6, 7]],
  ])('%i days/week → %j', (n, days) => expect(defaultTrainingDays(n)).toEqual(days));

  it('returns a copy', () => {
    defaultTrainingDays(1).push(7);
    expect(defaultTrainingDays(1)).toEqual([1]);
  });
});

describe('isTrainingDay', () => {
  it.each([
    ['2026-12-07', [1], true], // Monday
    ['2026-12-13', [7], true], // Sunday
    ['2026-12-13', [1, 3, 5], false],
    ['2026-12-10', [], false],
  ])('%s in %j → %p', (day, days, expected) => expect(isTrainingDay(day, days)).toBe(expected));
});

describe('nextTrainingDay', () => {
  it.each([
    ['strictly after', '2026-12-07', [1, 3, 5], '2026-12-09'],
    ['wraps to next week', '2026-12-11', [1, 3, 5], '2026-12-14'],
    ['same weekday a week later', '2026-12-07', [1], '2026-12-14'],
    ['across the year', '2026-12-31', [5], '2027-01-01'],
    ['none planned', '2026-12-07', [], null],
  ])('%s', (_, from, days, expected) => expect(nextTrainingDay(from, days)).toBe(expected));
});
