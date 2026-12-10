import { formatDuration, prescription } from './format';

test.each([
  [0, '0 s'],
  [45, '45 s'],
  [60, '1 min'],
  [90, '1 min 30 s'],
  [1200, '20 min'],
])('formatDuration(%i) → %s', (s, expected) => {
  expect(formatDuration(s)).toBe(expected);
});

test.each([
  [{ sets: 3, reps: 12, seconds: null }, '3 × 12 reps'],
  [{ sets: 3, reps: null, seconds: 30 }, '3 × 30 s'],
  [{ sets: 1, reps: null, seconds: 1200 }, '20 min'],
  [{ sets: 8, reps: null, seconds: 20 }, '8 × 20 s'],
])('prescription(%o) → %s', (e, expected) => {
  expect(prescription(e)).toBe(expected);
});
