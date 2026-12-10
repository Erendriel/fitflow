import type { Mood } from '@/features/retention';

import { physiqueFor, type Physique } from './physique';

describe('physiqueFor', () => {
  it.each<[Mood, boolean, number, Physique]>([
    ['hyped', false, 0, 'fit'],
    ['hyped', false, 4, 'buff'],
    ['hyped', true, 0, 'buff'],
    ['proud', false, 3, 'fit'],
    ['proud', false, 12, 'buff'],
    ['proud', true, 1, 'buff'],
    ['happy', true, 10, 'fit'],
    ['happy', false, 0, 'fit'],
    ['chill', false, 0, 'fit'],
    ['bored', true, 8, 'lean'],
    ['grumpy', false, 0, 'skinny'],
    ['angry', false, 0, 'skeleton'],
    ['angry', true, 52, 'skeleton'],
  ])('%s, comeback %p, streak %p → %s', (mood, comebackRepairedRecently, streak, expected) => {
    expect(physiqueFor({ mood, comebackRepairedRecently, streak })).toBe(expected);
  });
});
