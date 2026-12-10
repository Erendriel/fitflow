import { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';

import type { CoachId } from '@/features/retention';

import type { LiveMood } from '../coaches';
import type { BandId, OutfitId } from '../outfits';
import { BUST_POSE, bustViewBox } from '../rig/frame';
import { buildCoachShapes, PHYSIQUE_PARAMS } from '../rig/shapes';
import type { Physique } from '../services/physique';

export type CoachFaceProps = {
  coach: CoachId;
  mood: LiveMood;
  physique?: Physique;
  outfit?: OutfitId;
  band?: BandId | null;
  size: number;
  /** `body` = head and shoulders, `extras` = mood effects (steam, zzz, sparkles, sweat) for a separate animated layer. */
  layer?: 'body' | 'extras';
};

const VIEW_BOX = bustViewBox().join(' ');

/** Static head-and-shoulders drawing. Decorative: the parent carries the accessibility label. */
export function CoachFace({ coach, mood, physique = 'fit', outfit = 'starter', band = null, size, layer = 'body' }: CoachFaceProps) {
  const shapes = useMemo(
    () =>
      buildCoachShapes({ coach, pose: BUST_POSE, mood, view: 'front', physique: PHYSIQUE_PARAMS[physique], skeleton: physique === 'skeleton', outfit, band })[layer],
    [coach, mood, physique, outfit, band, layer],
  );
  return (
    <Svg width={size} height={size} viewBox={VIEW_BOX} accessible={false}>
      {shapes.map((s, i) => (
        <Path key={i} d={s.d} fill={s.fill} stroke={s.stroke} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}
