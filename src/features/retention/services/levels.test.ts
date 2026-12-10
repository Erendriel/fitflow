import { levelFromXp, xpForLevel } from './levels';

describe('xpForLevel', () => {
  it.each([
    [1, 0],
    [2, 100],
    [3, 283],
    [4, 520],
    [5, 800],
    [10, 2700],
  ])('level %i needs %i total XP', (n, xp) => expect(xpForLevel(n)).toBe(xp));
});

describe('levelFromXp', () => {
  it.each([
    [0, { level: 1, xpIntoLevel: 0, xpForNext: 100, progress: 0 }],
    [-50, { level: 1, xpIntoLevel: 0, xpForNext: 100, progress: 0 }],
    [99, { level: 1, xpIntoLevel: 99, xpForNext: 100, progress: 0.99 }],
    [100, { level: 2, xpIntoLevel: 0, xpForNext: 183, progress: 0 }],
    [282, { level: 2, xpIntoLevel: 182, xpForNext: 183, progress: 182 / 183 }],
    [283, { level: 3, xpIntoLevel: 0, xpForNext: 237, progress: 0 }],
    [2700, { level: 10, xpIntoLevel: 0, xpForNext: 462, progress: 0 }],
  ])('%i XP', (xp, expected) => expect(levelFromXp(xp)).toEqual(expected));
});
