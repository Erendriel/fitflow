import { nextSession, startOfIsoWeek } from './next-workout';

describe('startOfIsoWeek', () => {
  test.each([
    ['Monday stays', new Date(2026, 11, 7, 9, 30), new Date(2026, 11, 7)],
    ['Wednesday', new Date(2026, 11, 9, 23, 59), new Date(2026, 11, 7)],
    ['Sunday belongs to the week before', new Date(2026, 11, 13, 12), new Date(2026, 11, 7)],
    ['across a month boundary', new Date(2027, 0, 1), new Date(2026, 11, 28)],
  ])('%s', (_, input, expected) => {
    expect(startOfIsoWeek(input)).toEqual(expected);
  });
});

describe('nextSession', () => {
  const sessions = [
    { id: 'c', position: 3 },
    { id: 'a', position: 1 },
    { id: 'b', position: 2 },
  ];

  test.each<[string, string[], string, boolean]>([
    ['nothing done → first by position', [], 'a', false],
    ['first done → second', ['a'], 'b', false],
    ['out-of-order completions', ['a', 'c'], 'b', false],
    ['all done → week complete, start over', ['a', 'b', 'c'], 'a', true],
  ])('%s', (_, done, id, weekComplete) => {
    expect(nextSession(sessions, new Set(done))).toEqual({ session: expect.objectContaining({ id }), weekComplete });
  });

  test('no sessions → null', () => {
    expect(nextSession([], new Set())).toBeNull();
  });
});
