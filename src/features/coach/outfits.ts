/** Coach cosmetics bought with coins. Independent of coach, mood and physique. */
export type OutfitId = 'starter' | 'track-suit' | 'basketball' | 'runner' | 'boxer' | 'yoga' | 'superhero';

export const OUTFITS: Record<OutfitId, { title: string }> = {
  starter: { title: 'Starter kit' },
  'track-suit': { title: 'Retro track suit' },
  basketball: { title: 'Court jersey' },
  runner: { title: 'Race day' },
  boxer: { title: 'Title fight' },
  yoga: { title: 'Zen flow' },
  superhero: { title: 'Super coach' },
};

/** Sweatband colour codes sold in the shop; null = the coach's default band. */
export type BandId = 'band-coral' | 'band-sky' | 'band-violet' | 'band-gold';
