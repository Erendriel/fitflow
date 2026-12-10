/**
 * Raster coach art registry. Drop PNGs named like the keys below in docs/coach/art/ and run
 * `npm run coach-art`: it optimises them into assets/coach/ and regenerates ./generated.ts.
 * Missing pictures fall back to the procedural rig.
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
 *   full, mood 'gone'             → grave
 *   bust, mood 'gone'             → ghost portrait (mood-gone), else grave
 *   bust                          → mood
 *   full, physique fit or buff    → outfit (null outfit = starter), else physique
 *   full, other physiques         → physique (outfits only exist for the fit/buff body)
 *   full, none of the above       → the mood bust
 */
import type { CoachId } from '@/features/retention';

import { GENERATED_ART } from './generated';

import type { CoachMood } from '../coaches';
import type { Physique } from '../services/physique';

/** Values are `require()`d asset ids (numbers); an array holds alternative versions of the same picture. */
export type ArtRegistry = Readonly<Partial<Record<string, number | readonly number[]>>>;

export const COACH_ART: ArtRegistry = GENERATED_ART;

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
    if (!Array.isArray(v)) return v as number | undefined;
    return v.length ? v[Math.abs(Math.trunc(seed)) % v.length] : undefined;
  };
  // Gone: the grave for the full figure, the ghost portrait for busts (grave if there's no ghost).
  if (mood === 'gone')
    return (variant === 'bust' ? get(`${coach}-mood-gone`) : undefined) ?? get(`${coach}-grave`) ?? null;
  if (variant === 'bust') return get(`${coach}-mood-${mood}`) ?? null;
  const body = physique ?? 'fit';
  const dressed =
    body === 'fit' || body === 'buff' ? get(`${coach}-outfit-${outfit ?? 'starter'}`) : undefined;
  // Until full-body art exists, the mood portrait stands in (better than the procedural fallback).
  return dressed ?? get(`${coach}-physique-${body}`) ?? get(`${coach}-mood-${mood}`) ?? null;
}

/** Holds without their own art reuse another demo's frame as a still: a plank is the push-up's top position. */
const DEMO_STILLS: Readonly<Record<string, readonly [slug: string, frame: number]>> = {
  plank: ['push-up', 0],
};

/** Illustrated frames of an exercise demo in order (start, end, …), or null to use the procedural rig. */
export function demoArtFor(
  coach: CoachId,
  slug: string,
  art: ArtRegistry = COACH_ART,
): readonly number[] | null {
  const own = art[`${coach}-demo-${slug}`];
  const still = own === undefined ? DEMO_STILLS[slug] : undefined;
  const frames = own ?? (still ? art[`${coach}-demo-${still[0]}`] : undefined);
  if (frames === undefined) return null;
  const list = Array.isArray(frames) ? frames : [frames as number];
  if (still) return list[still[1]] === undefined ? null : [list[still[1]]];
  return list.length ? list : null;
}
