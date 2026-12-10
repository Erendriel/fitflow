/**
 * The 'gone' coach: a cartoon gravestone with "RIP" and the coach's name carved in, the sweatband hanging on
 * a corner, a cobweb, a dangling spider, grass, the folded outfit, and a faint grumpy ghost peeking over the top.
 * Units match the rig (ground at y = 0); pure, like buildCoachShapes.
 */
import type { CoachId } from '@/features/retention';
import { coachColors } from '@/shared/theme';

import type { BandId, OutfitId } from '../outfits';
import type { ViewBox } from './frame';
import { capsule, circle, wearFor, type Shape } from './shapes';

export type GraveShapes = {
  /** Behind the stone (floats). */
  ghost: Shape[];
  body: Shape[];
  /** In front (the spider bobs). */
  extras: Shape[];
};

export const GRAVE_VIEW_BOX: ViewBox = [-39, -80, 78, 82];

// Stroke font for the carved letters, unit box 1 × 1.4, y down.
const GLYPHS: Record<string, [number, number][][]> = {
  R: [[[0, 1.4], [0, 0], [0.6, 0], [0.9, 0.2], [0.9, 0.5], [0.6, 0.7], [0, 0.7]], [[0.45, 0.7], [0.95, 1.4]]],
  I: [[[0.5, 0], [0.5, 1.4]]],
  P: [[[0, 1.4], [0, 0], [0.6, 0], [0.9, 0.2], [0.9, 0.5], [0.6, 0.7], [0, 0.7]]],
  G: [[[0.95, 0.25], [0.7, 0], [0.3, 0], [0, 0.35], [0, 1.05], [0.3, 1.4], [0.7, 1.4], [0.95, 1.15], [0.95, 0.75], [0.55, 0.75]]],
  Y: [[[0, 0], [0.5, 0.7], [1, 0]], [[0.5, 0.7], [0.5, 1.4]]],
  M: [[[0, 1.4], [0, 0], [0.5, 0.8], [1, 0], [1, 1.4]]],
  B: [
    [[0, 0], [0, 1.4], [0.65, 1.4], [0.95, 1.15], [0.95, 0.95], [0.65, 0.7], [0, 0.7]],
    [[0, 0], [0.6, 0], [0.85, 0.2], [0.85, 0.45], [0.6, 0.7]],
  ],
  O: [[[0.5, 0], [0.1, 0.2], [0, 0.7], [0.1, 1.2], [0.5, 1.4], [0.9, 1.2], [1, 0.7], [0.9, 0.2], [0.5, 0]]],
  S: [[[0.95, 0.2], [0.7, 0], [0.3, 0], [0.05, 0.2], [0.05, 0.5], [0.3, 0.68], [0.7, 0.72], [0.95, 0.9], [0.95, 1.2], [0.7, 1.4], [0.3, 1.4], [0.05, 1.2]]],
};

/** Centered text as one stroked path: `size` = letter width, `top` = y of the cap line. */
export function carve(text: string, top: number, size: number, gap: number) {
  const width = text.length * size + (text.length - 1) * gap;
  let d = '';
  [...text].forEach((ch, i) => {
    const x0 = -width / 2 + i * (size + gap);
    for (const line of GLYPHS[ch] ?? []) {
      d += line.map(([x, y], j) => `${j ? 'L' : 'M'}${(x0 + x * size).toFixed(1)} ${(top + y * size).toFixed(1)}`).join('');
    }
  });
  return d;
}

export function buildGraveShapes({ coach, band, outfit = 'starter' }: { coach: CoachId; band?: BandId | null; outfit?: OutfitId }): GraveShapes {
  const C = coachColors;
  const bandColor = band ? C.bands[band] : C[coach].band;
  const ghost: Shape[] = [];
  const body: Shape[] = [];
  const extras: Shape[] = [];
  const g = (d: string, fill: string, opacity = 0.75) => ghost.push({ d, fill, opacity });
  const fill = (d: string, color: string, into: Shape[] = body) => into.push({ d, fill: color });
  const line = (d: string, color: string, width: number, into: Shape[] = body) => into.push({ d, fill: 'none', stroke: color, width });

  // Ghost: a sheet with the coach's hair silhouette, band and a sulky face, peeking over the stone.
  g('M-13 -60A13 13 0 0 1 13 -60L13 -44Q9 -48 5 -44Q1 -48 -3 -44Q-7 -48 -13 -44Z', C.ghost);
  if (coach === 'bro') g(circle({ x: -3, y: -73 }, 4.5) + circle({ x: 3.5, y: -73.5 }, 4.2), C.ghost);
  else g('M2 -72Q14 -82 17 -66Q15 -63 12 -61Q14 -72 4 -68Z', C.ghost);
  g('M-12.6 -65Q0 -63.5 12.6 -65L12.9 -62Q0 -60.5 -12.9 -62Z', bandColor, 0.85);
  line('M-7.5 -58.5L-3 -57.3M7.5 -58.5L3 -57.3', C.ink, 1.2, ghost);
  g(circle({ x: -5, y: -55 }, 1.4) + circle({ x: 5, y: -55 }, 1.4), C.ink, 0.85);
  line('M-2.5 -50.5Q0 -52.5 2.5 -50.5', C.ink, 1.1, ghost);
  for (const s of ghost) if (s.stroke) s.opacity = 0.85;

  // Stone with a shaded right edge, on a base slab.
  fill('M-20 -2L-20 -26A20 20 0 0 1 20 -26L20 -2Z', C.stoneShade);
  fill('M-20 -2L-20 -26A19 20 0 0 1 18 -26L18 -2Z', C.stone);
  fill('M-25 -6Q-25 -7 -24 -7L24 -7Q25 -7 25 -6L25 0L-25 0Z', C.stoneBase);
  line(carve('RIP', -37, 5.5, 2.4), C.carve, 1.6);
  line(carve(coach === 'bro' ? 'GYMBRO' : 'GYMSIS', -22.5, 3.9, 1.3), C.carve, 1.1);
  line('M-11 -12Q-4 -14 1 -12M-6 -9.5Q-1 -11 5 -9.5', C.stoneShade, 1); // weathering
  // Cobweb in the top-left corner.
  line('M-17 -36L-26 -46M-17 -36L-28 -38M-17 -36L-22 -48M-24 -43.5Q-24.5 -40 -26.5 -39.2M-20.8 -42Q-21.8 -39.5 -23.2 -38.6', C.cobweb, 0.6);
  // Sweatband slung over the right shoulder of the stone.
  line('M10.5 -40.5Q16 -46 20.5 -36.5Q21.5 -33 18.5 -32.5Q14 -34 10.5 -40.5Z', bandColor, 2.6);
  // Folded outfit top on the ground, with a collar notch.
  const top = wearFor(coach, outfit).top;
  fill('M15 -1L15 -5Q15 -7 17 -7L29 -7Q31 -7 31 -5L31 -1Z', top);
  line('M20.5 -7L23 -4.5L25.5 -7', C.ink, 0.8);
  // Grass tufts.
  for (const x of [-27, 9]) {
    fill(`M${x} 0L${x + 1.2} -5L${x + 2.2} 0Z`, C.grass);
    fill(`M${x + 1.5} 0L${x + 3.5} -7L${x + 4} 0Z`, C.grassLight);
    fill(`M${x + 3.5} 0L${x + 6} -4.5L${x + 5.6} 0Z`, C.grass);
  }
  // Spider on its thread.
  line('M19.5 -33L25 -17', C.cobweb, 0.6, extras);
  line('M22.6 -17.5L27.4 -14.5M27.4 -17.5L22.6 -14.5M22.2 -16L27.8 -16', C.cobweb, 0.8, extras);
  fill(circle({ x: 25, y: -16 }, 1.9), C.cobweb, extras);
  fill(capsule({ x: 25, y: -14 }, { x: 25, y: -13.8 }, 1.4, 1.4), C.cobweb, extras);
  return { ghost, body, extras };
}
