import { formatClock, motivationalMessage, outcomeOf, spokenClock } from './summary';

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [-500, '0:00'],
    [999, '0:01'], // counts down in whole seconds: never shows 0:00 while time remains
    [45_000, '0:45'],
    [65_000, '1:05'],
    [600_000, '10:00'],
    [3_750_000, '1:02:30'],
  ])('%p ms -> %p', (ms, out) => expect(formatClock(ms)).toBe(out));
});

describe('spokenClock', () => {
  it.each([
    [1_000, '1 second'],
    [45_000, '45 seconds'],
    [60_000, '1 minute'],
    [125_000, '2 minutes 5 seconds'],
  ])('%p ms -> %p', (ms, out) => expect(spokenClock(ms)).toBe(out));
});

describe('outcomeOf', () => {
  it.each([
    ['completed', 5, 5, 'completed'],
    ['completed', 3, 5, 'ended_early'],
    ['cancelled', 5, 5, 'cancelled'],
  ] as const)('%s %p/%p -> %s', (status, done, total, out) => expect(outcomeOf(status, done, total)).toBe(out));
});

describe('motivationalMessage', () => {
  it('is deterministic for the same session', () => {
    expect(motivationalMessage('completed', 1, 'abc')).toBe(motivationalMessage('completed', 1, 'abc'));
  });

  it.each([
    ['completed', 1, /done|finished/i],
    ['ended_early', 0.8, /most|solid/i],
    ['ended_early', 0.2, /some|shorter/i],
    ['cancelled', 0, /next workout|try again/i],
  ] as const)('%s at %p picks from the matching pool', (outcome, ratio, re) => {
    for (const seed of ['a', 'b', 'session-123', '']) expect(motivationalMessage(outcome, ratio, seed)).toMatch(re);
  });
});
