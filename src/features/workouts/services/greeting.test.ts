import { greeting } from './greeting';

test.each([
  [3, 'Ana', 'Good evening, Ana'],
  [5, 'Ana', 'Good morning, Ana'],
  [11, null, 'Good morning'],
  [12, 'Ana', 'Good afternoon, Ana'],
  [18, undefined, 'Good evening'],
])('hour %i, name %s → %s', (hour, name, expected) => {
  expect(greeting(hour, name)).toBe(expected);
});
