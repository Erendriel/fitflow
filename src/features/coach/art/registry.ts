/**
 * Raster coach art (PNG) registry. Empty until the illustrations land in `assets/coach/`; until then
 * <CoachArt> draws the procedural rig. Adding a picture is one line in COACH_ART, e.g.
 *
 *   'bro-mood-happy': require('../../../../assets/coach/bro-mood-happy.png'),
 *
 * Keys (coach = bro | sis):
 *   `${coach}-mood-${mood}`         bust: head and shoulders per mood (hyped … angry)
 *   `${coach}-physique-${physique}` full body per physique (buff | fit | lean | skinny | skeleton)
 *   `${coach}-outfit-${outfit}`     full body wearing an outfit (starter | track-suit | …), drawn fit/buff
 *   `${coach}-grave`                the 'gone' gravestone
 *
 * A key may hold several pictures (files `bro-mood-hyped.png`, `bro-mood-hyped-2.png`, …): one is picked
 * per day (`seed`), so the coach varies without flickering between renders.
 *
 * Selection (artFor), first match wins, otherwise null = procedural fallback:
 *   any variant, mood 'gone'      → grave
 *   bust                          → mood
 *   full, physique fit or buff    → outfit (null outfit = starter), else physique
 *   full, other physiques         → physique (outfits only exist for the fit/buff body)
 */
import type { CoachId } from '@/features/retention';

import type { CoachMood } from '../coaches';
import type { Physique } from '../services/physique';

/** Values are `require()`d asset ids (numbers); an array holds alternative versions of the same picture. */
export type ArtRegistry = Readonly<Partial<Record<string, number | readonly number[]>>>;

export const COACH_ART: ArtRegistry = {};

export type ArtQuery = {
  coach: CoachId;
  mood: CoachMood;
  physique?: Physique | null;
  outfit?: string | null;
  variant: 'bust' | 'full';
  /** Picks among alternative versions; pass something stable such as the local day number. */
  seed?: number;
};

export function artFor(
  { coach, mood, physique, outfit, variant, seed = 0 }: ArtQuery,
  art: ArtRegistry = COACH_ART,
) {
  const get = (key: string) => {
    const v = art[key];
    if (v === undefined || typeof v === 'number') return v;
    return v.length ? v[Math.abs(Math.trunc(seed)) % v.length] : undefined;
  };
  if (mood === 'gone') return get(`${coach}-grave`) ?? null;
  if (variant === 'bust') return get(`${coach}-mood-${mood}`) ?? null;
  const body = physique ?? 'fit';
  const dressed =
    body === 'fit' || body === 'buff' ? get(`${coach}-outfit-${outfit ?? 'starter'}`) : undefined;
  return dressed ?? get(`${coach}-physique-${body}`) ?? null;
}
