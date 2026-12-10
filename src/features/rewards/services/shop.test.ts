import type { ShopItem } from '@/infrastructure/repositories/economy-repository';

import { bandFromCode, buyState, lockFor, outfitFromCode, rewardErrorCopy, shopSections } from './shop';

// economyErrorCode lives next to the repository, whose module creates the Supabase client.
jest.mock('@/infrastructure/supabase/client', () => ({ supabase: {} }));

const item = (code: string, kind: ShopItem['kind'], price = 100, plan_id: string | null = null): ShopItem => ({
  id: `id-${code}`,
  code,
  kind,
  title: code,
  price,
  plan_id,
});
const shield = item('streak-shield', 'streak_shield');
const outfit = item('outfit-boxer', 'cosmetic', 300);
const band = item('band-gold', 'cosmetic', 120);
const program = item('program-03', 'program_unlock', 300, 'plan-3');

describe('cosmetic codes', () => {
  test.each([
    ['outfit-boxer', 'boxer'],
    ['outfit-track-suit', 'track-suit'],
    ['outfit-unknown', 'starter'],
    ['band-gold', 'starter'],
    [null, 'starter'],
  ])('outfit %s → %s', (code, expected) => expect(outfitFromCode(code)).toBe(expected));

  test.each([
    ['band-sky', 'band-sky'],
    ['band-pink', null],
    [null, null],
  ])('band %s → %s', (code, expected) => expect(bandFromCode(code)).toBe(expected));
});

test('shopSections groups by kind and code, dropping empty sections', () => {
  const sections = shopSections([program, band, outfit, shield]);
  expect(sections.map((s) => [s.key, s.items.map((i) => i.code)])).toEqual([
    ['shields', ['streak-shield']],
    ['outfits', ['outfit-boxer']],
    ['bands', ['band-gold']],
    ['programs', ['program-03']],
  ]);
  expect(shopSections([band]).map((s) => s.key)).toEqual(['bands']);
});

describe('lockFor', () => {
  const shop = { items: [program], owned: [] as string[] };
  test.each([
    ['a priced plan not bought', 'plan-3', shop, undefined, program],
    ['a free plan', 'plan-1', shop, undefined, null],
    ['a bought plan', 'plan-3', { ...shop, owned: [program.id] }, undefined, null],
    ['the active plan', 'plan-3', shop, 'plan-3', null],
    ['while the shop is unknown', 'plan-3', undefined, undefined, null],
  ])('%s', (_, planId, s, active, expected) => expect(lockFor(planId, s, active)).toBe(expected));
});

describe('buyState', () => {
  test.each([
    ['affordable', outfit, [], 500, 0, { kind: 'buyable', balanceAfter: 200 }],
    ['exact balance', outfit, [], 300, 0, { kind: 'buyable', balanceAfter: 0 }],
    ['short', outfit, [], 120, 0, { kind: 'short', missing: 180 }],
    ['owned beats price', outfit, [outfit.id], 0, 0, { kind: 'owned' }],
    ['shield below the cap', shield, [shield.id], 100, 1, { kind: 'buyable', balanceAfter: 0 }],
    ['shield at the cap', shield, [], 999, 2, { kind: 'shield_limit' }],
  ] as const)('%s', (_, i, owned, coins, held, expected) => {
    expect(buyState(i, owned, coins, held)).toEqual(expected);
  });
});

describe('rewardErrorCopy', () => {
  test.each([
    [new Error('insufficient_coins'), 'Not enough coins'],
    [{ message: 'shield_limit' }, 'Shield slots full'],
    [{ message: 'plan_locked' }, 'Program locked'],
    [new Error('Network request failed'), 'Something went wrong'],
    [null, 'Something went wrong'],
  ])('%o → %s', (e, title) => expect(rewardErrorCopy(e).title).toBe(title));
});
