import { MOODS } from '@/features/retention';

import { OUTFITS, type OutfitId } from '../outfits';
import { FRONT_STAND } from '../poses';
import { PHYSIQUES } from '../services/physique';
import { buildCoachShapes, capsule, lerpParams, PHYSIQUE_PARAMS } from './shapes';

describe('buildCoachShapes', () => {
  const build = (over: Partial<Parameters<typeof buildCoachShapes>[0]> = {}) =>
    buildCoachShapes({ coach: 'bro', pose: FRONT_STAND, mood: 'happy', view: 'front', physique: PHYSIQUE_PARAMS.fit, skeleton: false, ...over });

  it('produces valid path data for every coach, mood, physique and outfit', () => {
    for (const coach of ['bro', 'sis'] as const)
      for (const mood of MOODS)
        for (const physique of PHYSIQUES)
          for (const outfit of Object.keys(OUTFITS) as OutfitId[]) {
            const { body, extras } = build({ coach, mood, outfit, physique: PHYSIQUE_PARAMS[physique], skeleton: physique === 'skeleton' });
            for (const s of [...body, ...extras]) {
              expect(s.d).toMatch(/^M/);
              expect(s.d).not.toMatch(/NaN|undefined/);
            }
          }
  });

  it('keeps the slot count while the physique morphs', () => {
    const counts = [0, 0.3, 1].map((t) => build({ physique: lerpParams(PHYSIQUE_PARAMS.fit, PHYSIQUE_PARAMS.skinny, t) }).body.length);
    expect(new Set(counts).size).toBe(1);
  });

  it('adds mood extras', () => {
    expect(build({ mood: 'happy' }).extras).toHaveLength(0);
    expect(build({ mood: 'angry' }).extras).toHaveLength(2); // steam both sides
    expect(build({ mood: 'bored' }).extras).toHaveLength(3); // zzz
  });

  it('uses the purchased band colour', () => {
    const fills = (band: 'band-gold' | null) => build({ band }).body.map((s) => s.fill);
    expect(fills('band-gold')).not.toEqual(fills(null));
  });

  it('draws a degenerate capsule as a circle', () => {
    expect(capsule({ x: 1, y: 1 }, { x: 1, y: 1 }, 2, 2)).toMatch(/a2 2/);
  });
});
