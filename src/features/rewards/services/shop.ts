// Direct module (not the barrel): keeps this pure file free of the SVG/Reanimated components.
import { OUTFITS, type BandId, type OutfitId } from '@/features/coach/outfits';
import { MAX_SHIELDS } from '@/features/retention/services/weekly-streak';
import { economyErrorCode, type ShopItem } from '@/infrastructure/repositories/economy-repository';

export type Shop = { items: ShopItem[]; owned: string[] };

const BANDS: readonly BandId[] = ['band-coral', 'band-sky', 'band-violet', 'band-gold'];

/** Shop code / profiles.coach_outfit ('outfit-<id>') → rig outfit; null or unknown = the starter kit. */
export function outfitFromCode(code: string | null | undefined): OutfitId {
  const id = code?.startsWith('outfit-') ? code.slice('outfit-'.length) : null;
  return id && id in OUTFITS ? (id as OutfitId) : 'starter';
}

/** Shop code / profiles.coach_band → rig band; null or unknown = the coach's default band. */
export const bandFromCode = (code: string | null | undefined): BandId | null =>
  BANDS.find((b) => b === code) ?? null;

export type ShopSectionKey = 'shields' | 'outfits' | 'bands' | 'programs';
export type ShopSection = { key: ShopSectionKey; title: string; items: ShopItem[] };

const SECTIONS: { key: ShopSectionKey; title: string; match: (i: ShopItem) => boolean }[] = [
  { key: 'shields', title: 'Streak shields', match: (i) => i.kind === 'streak_shield' },
  { key: 'outfits', title: 'Coach outfits', match: (i) => i.kind === 'cosmetic' && i.code.startsWith('outfit-') },
  { key: 'bands', title: 'Sweatbands', match: (i) => i.kind === 'cosmetic' && bandFromCode(i.code) !== null },
  { key: 'programs', title: 'Programs', match: (i) => i.kind === 'program_unlock' },
];

/** Catalog grouped for the shop screen; empty sections are left out. */
export const shopSections = (items: readonly ShopItem[]): ShopSection[] =>
  SECTIONS.map(({ key, title, match }) => ({ key, title, items: items.filter(match) })).filter((s) => s.items.length);

/**
 * The unlock item for a coin-priced plan the user has not bought, or null when the plan is free or owned.
 * The active plan is never locked: assign_plan re-assigning it is a no-op (onboarding may hand out a priced plan).
 */
export function lockFor(planId: string, shop: Shop | undefined, activePlanId?: string): ShopItem | null {
  if (!shop || planId === activePlanId) return null;
  const item = shop.items.find((i) => i.kind === 'program_unlock' && i.plan_id === planId);
  return item && !shop.owned.includes(item.id) ? item : null;
}

export type BuyState =
  | { kind: 'owned' }
  | { kind: 'shield_limit' }
  | { kind: 'short'; missing: number }
  | { kind: 'buyable'; balanceAfter: number };

/** What the buy control shows for one item. Shields are consumables: never "owned", capped at MAX_SHIELDS. */
export function buyState(item: ShopItem, owned: readonly string[], coins: number, shieldsHeld: number): BuyState {
  if (item.kind === 'streak_shield') {
    if (shieldsHeld >= MAX_SHIELDS) return { kind: 'shield_limit' };
  } else if (owned.includes(item.id)) {
    return { kind: 'owned' };
  }
  if (coins < item.price) return { kind: 'short', missing: item.price - coins };
  return { kind: 'buyable', balanceAfter: coins - item.price };
}

const messageOf = (e: unknown) =>
  e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : '';

const COPY = {
  insufficient_coins: { title: 'Not enough coins', message: 'Finish workouts to earn more coins, then come back.' },
  shield_limit: {
    title: 'Shield slots full',
    message: `You can hold up to ${MAX_SHIELDS} shields. One is used automatically when you miss a week.`,
  },
  already_owned: { title: 'Already yours', message: 'You already own this item.' },
  item_not_found: { title: 'No longer available', message: 'This item was removed from the shop.' },
  cosmetic_not_owned: { title: 'Not unlocked yet', message: 'Buy this item in the shop before equipping it.' },
  plan_locked: { title: 'Program locked', message: 'Unlock this program with coins before switching to it.' },
} as const;

/** Friendly alert copy for a purchase, equip or plan-switch failure. */
export function rewardErrorCopy(e: unknown, fallbackTitle = 'Something went wrong'): { title: string; message: string } {
  const code = economyErrorCode(e) ?? (messageOf(e) === 'plan_locked' ? 'plan_locked' : null);
  return code ? COPY[code] : { title: fallbackTitle, message: 'Check your connection and try again.' };
}
