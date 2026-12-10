import { addDays, dayToLocalDate, daysBetween, isoWeekday, startOfIsoWeekDay, toLocalDay } from './dates';

describe('toLocalDay', () => {
  it.each([
    [new Date(2026, 11, 9, 0, 0), '2026-12-09'],
    [new Date(2026, 11, 9, 23, 59, 59), '2026-12-09'],
    [new Date(2026, 0, 1, 0, 0), '2026-01-01'],
  ])('%p -> %s (local fields, not UTC)', (date, day) => {
    expect(toLocalDay(date)).toBe(day);
    expect(toLocalDay(date.toISOString())).toBe(day);
  });
});

describe('day arithmetic', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2028-03-01', -1, '2028-02-29'], // leap year
    ['2026-03-08', 1, '2026-03-09'], // US spring-forward day
    ['2026-11-01', 1, '2026-11-02'], // US fall-back day
    ['2026-12-09', -56, '2026-10-14'],
  ])('addDays(%s, %d) = %s', (day, n, out) => {
    expect(addDays(day, n)).toBe(out);
    expect(daysBetween(day, out)).toBe(n);
  });

  it.each([
    ['2026-12-07', 0, '2026-12-07'], // Monday
    ['2026-12-09', 2, '2026-12-07'],
    ['2026-12-13', 6, '2026-12-07'], // Sunday belongs to the week before it
    ['2027-01-01', 4, '2026-12-28'], // week spanning the new year
  ])('%s is weekday %d, week starts %s', (day, wd, start) => {
    expect(isoWeekday(day)).toBe(wd);
    expect(startOfIsoWeekDay(day)).toBe(start);
  });

  it('dayToLocalDate round-trips', () => {
    expect(toLocalDay(dayToLocalDate('2026-03-08'))).toBe('2026-03-08');
  });
});
