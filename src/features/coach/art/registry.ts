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
 * Selection (artFor), first match wins, otherwise null = procedural fallback:
 *   any variant, mood 'gone'      → grave
 *   bust                          → mood
 *   full, physique fit or buff    → outfit (null outfit = starter), else physique
 *   full, other physiques         → physique (outfits only exist for the fit/buff body)
 */
import type { CoachId } from '@/features/retention';

import type { CoachMood } from '../coaches';
import type { Physique } from '../services/physique';

/** Values are `require()`d asset ids (numbers). */
export type ArtRegistry = Readonly<Partial<Record<string, number>>>;

export const COACH_ART: ArtRegistry = {};

export type ArtQuery = {
  coach: CoachId;
  mood: CoachMood;
  physique?: Physique | null;
  outfit?: string | null;
  variant: 'bust' | 'full';
};

export function artFor({ coach, mood, physique, outfit, variant }: ArtQuery, art: ArtRegistry = COACH_ART) {
  if (mood === 'gone') return art[`${coach}-grave`] ?? null;
  if (variant === 'bust') return art[`${coach}-mood-${mood}`] ?? null;
  const body = physique ?? 'fit';
  const dressed = body === 'fit' || body === 'buff' ? art[`${coach}-outfit-${outfit ?? 'starter'}`] : undefined;
  return dressed ?? art[`${coach}-physique-${body}`] ?? null;
}
