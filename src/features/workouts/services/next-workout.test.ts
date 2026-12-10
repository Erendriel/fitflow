import { nextSession } from './next-workout';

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
    expect(nextSession(sessions, new Set(done))).toEqual({
      session: expect.objectContaining({ id }),
      weekComplete,
    });
  });

  test('no sessions → null', () => {
    expect(nextSession([], new Set())).toBeNull();
  });
});
