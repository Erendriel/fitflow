/**
 * Pure drawing geometry for the coaches: (coach, pose, mood, physique, outfit) → SVG paths.
 * Consumed by the React Native components (per frame, as a worklet) and by the offline preview script.
 *
 * Style (docs/coach/reference.png): warm dark-brown line art + soft cel shading. Every body part / garment is
 * one "part" made of 3 paths: an outline stroke, the part filled in its shade colour, and the same part inset
 * towards the light (upper left) in its base colour, which leaves a shaded rim on the lower right.
 * A part's primitives are unioned in one path, so muscles are just circles on the limb capsules and the
 * outline only follows the outer silhouette. Head features use head-local units (radius 17, y down).
 */
import type { CoachId } from '@/features/retention';
import { coachColors } from '@/shared/theme';

import type { LiveMood } from '../coaches';
import type { BandId, OutfitId } from '../outfits';
import type { Physique } from '../services/physique';
import { BONES, dir, solve, type Pose, type Solved, type Vec, type View } from './skeleton';

export type PhysiqueParams = {
  arm: number; // limb radii
  leg: number;
  chest: number; // torso half widths
  waist: number;
  bulge: number; // muscle circles
  neck: number;
  traps: number;
  droop: number; // 0..1 posture sag
  cheek: number; // 0..1 hollow cheeks
};

export const PHYSIQUE_PARAMS: Record<Physique, PhysiqueParams> = {
  buff: { arm: 6.6, leg: 6.6, chest: 20, waist: 11.5, bulge: 3.6, neck: 6.5, traps: 6.5, droop: 0, cheek: 0 },
  fit: { arm: 4.3, leg: 5.2, chest: 12, waist: 9.5, bulge: 1.2, neck: 3.8, traps: 0, droop: 0, cheek: 0 },
  lean: { arm: 3.4, leg: 4.3, chest: 10.5, waist: 8.2, bulge: 0.3, neck: 3.1, traps: 0, droop: 0.35, cheek: 0.35 },
  skinny: { arm: 2.5, leg: 3.2, chest: 8.8, waist: 7, bulge: 0, neck: 2.3, traps: 0, droop: 0.8, cheek: 1 },
  skeleton: { arm: 1.9, leg: 1.9, chest: 9, waist: 7, bulge: 0, neck: 1.6, traps: 0, droop: 0.5, cheek: 0 },
};

export function lerpParams(a: PhysiqueParams, b: PhysiqueParams, t: number): PhysiqueParams {
  'worklet';
  const m = (k: keyof PhysiqueParams) => a[k] + (b[k] - a[k]) * t;
  return {
    arm: m('arm'),
    leg: m('leg'),
    chest: m('chest'),
    waist: m('waist'),
    bulge: m('bulge'),
    neck: m('neck'),
    traps: m('traps'),
    droop: m('droop'),
    cheek: m('cheek'),
  };
}

export type Shape = { d: string; fill: string; stroke?: string; width?: number; opacity?: number };
export type CoachShapes = { body: Shape[]; extras: Shape[] };
export type ShapeInput = {
  coach: CoachId;
  pose: Pose;
  mood: LiveMood;
  view: View;
  physique: PhysiqueParams;
  /** Bones instead of flesh. A structural switch (different shape list), so it is not interpolated. */
  skeleton: boolean;
  /** Equipment held in both hands. */
  prop?: 'dumbbell';
  outfit?: OutfitId;
  /** Wristband colour (shop cosmetic); null = the coach's default. */
  band?: BandId | null;
};

type Wear = {
  top: string;
  topShade: string;
  sleeves: 'none' | 'short' | 'long';
  bottom: string;
  bottomShade: string;
  legs: 'shorts' | 'trunks' | 'long' | 'flared';
  stripe?: string; // down the middle of sleeves and trousers
  legStripe?: 'side' | 'curve'; // starter accents (accent colour)
  crop?: boolean;
  hood?: boolean;
  socks?: string;
  gloves?: string;
  wraps?: string;
  cape?: string;
  accent?: string;
  deco?: 'zip' | 'number' | 'bib' | 'emblem' | 'logo';
};

export function wearFor(coach: CoachId, outfit: OutfitId): Wear {
  'worklet';
  const O = coachColors.outfits;
  switch (outfit) {
    case 'track-suit':
      return { ...O.trackSuit, sleeves: 'long', legs: 'long', deco: 'zip' };
    case 'basketball':
      return { ...O.basketball, sleeves: 'none', legs: 'shorts', deco: 'number' };
    case 'runner':
      return { ...O.runner, sleeves: 'none', legs: 'shorts', deco: 'bib' };
    case 'boxer':
      return { ...O.boxer, sleeves: 'none', legs: 'trunks' };
    case 'yoga':
      return { ...O.yoga, sleeves: 'long', legs: 'flared' };
    case 'superhero':
      return { ...O.superhero, sleeves: 'short', legs: 'long', deco: 'emblem' };
    default: {
      // Starter kit (reference sheet): bro in a sleeveless hoodie and striped shorts, sis in a crop top and
      // leggings with curved stripes. Both carry the FitFlow "F" in their accent colour.
      const C = coachColors[coach];
      const bro = coach === 'bro';
      return {
        top: C.top,
        topShade: C.topShade,
        bottom: C.bottom,
        bottomShade: C.bottomShade,
        sleeves: 'none',
        legs: bro ? 'shorts' : 'long',
        legStripe: bro ? 'side' : 'curve',
        crop: !bro,
        hood: bro,
        accent: C.accent,
        deco: 'logo',
      };
    }
  }
}

const EMPTY = 'M0 0';
const OUTLINE = 1.7; // visible line weight: ~2% of a standing coach (heavier turns to mud at 64pt)
const LIGHT = { x: -0.45, y: -0.6 }; // inset direction of the lit part

function n1(v: number) {
  'worklet';
  return (Math.round(v * 10) / 10).toString();
}
function pt(p: Vec) {
  'worklet';
  return n1(p.x) + ' ' + n1(p.y);
}
function mix(a: Vec, b: Vec, t: number): Vec {
  'worklet';
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
function add(p: Vec, d: Vec, k: number): Vec {
  'worklet';
  return { x: p.x + d.x * k, y: p.y + d.y * k };
}

export function circle(c: Vec, r: number) {
  'worklet';
  if (r < 0.05) return EMPTY;
  const R = n1(r);
  return `M${n1(c.x - r)} ${n1(c.y)}a${R} ${R} 0 1 0 ${n1(2 * r)} 0a${R} ${R} 0 1 0 ${n1(-2 * r)} 0Z`;
}

/** Rounded limb segment from a (radius ra) to b (radius rb). */
export function capsule(a: Vec, b: Vec, ra: number, rb: number) {
  'worklet';
  if (ra < 0.05 && rb < 0.05) return EMPTY;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return circle(a, Math.max(ra, rb));
  const nx = -dy / len;
  const ny = dx / len;
  return (
    `M${pt({ x: a.x + nx * ra, y: a.y + ny * ra })}L${pt({ x: b.x + nx * rb, y: b.y + ny * rb })}` +
    `A${n1(rb)} ${n1(rb)} 0 0 0 ${pt({ x: b.x - nx * rb, y: b.y - ny * rb })}` +
    `L${pt({ x: a.x - nx * ra, y: a.y - ny * ra })}A${n1(ra)} ${n1(ra)} 0 0 0 ${pt({ x: a.x + nx * ra, y: a.y + ny * ra })}Z`
  );
}

/** Union of circles [c, r] and capsules [a, b, ra, rb]; `lit` = the inset, light-facing version. */
type Prim = [Vec, number] | [Vec, Vec, number, number];
function prims(list: Prim[], lit: boolean) {
  'worklet';
  let d = '';
  for (let i = 0; i < list.length; i++) {
    const q = list[i];
    if (q.length === 2) {
      const s = lit ? Math.min(1.5, q[1] * 0.3) : 0;
      d += circle(add(q[0], LIGHT, s), q[1] - s);
    } else {
      const s = lit ? Math.min(1.5, Math.min(q[2], q[3]) * 0.3) : 0;
      d += capsule(add(q[0], LIGHT, s), add(q[1], LIGHT, s), q[2] - s, q[3] - s);
    }
  }
  return d;
}

/** Closed polygon; `smooth` rounds it through edge midpoints. */
function poly(points: Vec[], smooth: boolean) {
  'worklet';
  const n = points.length;
  if (!smooth) {
    let d = 'M' + pt(points[0]);
    for (let i = 1; i < n; i++) d += 'L' + pt(points[i]);
    return d + 'Z';
  }
  let d = 'M' + pt(mix(points[n - 1], points[0], 0.5));
  for (let i = 0; i < n; i++) d += 'Q' + pt(points[i]) + ' ' + pt(mix(points[i], points[(i + 1) % n], 0.5));
  return d + 'Z';
}

type Face = {
  eyes: 'open' | 'smile' | 'wink' | 'calm' | 'sleepy' | 'small' | 'narrow';
  mouth: 'grin' | 'open' | 'smile' | 'soft' | 'flat' | 'frown' | 'shout';
  brow: [number, number]; // inner, outer y
  blush: boolean;
  sparkle: number;
  zzz: number;
  sweat: boolean;
  steam: boolean;
};

// 'gone' (the gravestone) is drawn by rig/grave.ts.
const FACES: Record<LiveMood, Face> = {
  hyped: { eyes: 'smile', mouth: 'grin', brow: [-6.2, -7], blush: true, sparkle: 2, zzz: 0, sweat: false, steam: false },
  proud: { eyes: 'wink', mouth: 'open', brow: [-5.6, -6.8], blush: true, sparkle: 1, zzz: 0, sweat: false, steam: false },
  happy: { eyes: 'open', mouth: 'open', brow: [-5.4, -6.4], blush: true, sparkle: 0, zzz: 0, sweat: false, steam: false },
  chill: { eyes: 'calm', mouth: 'soft', brow: [-4.6, -5], blush: true, sparkle: 0, zzz: 1, sweat: false, steam: false },
  bored: { eyes: 'sleepy', mouth: 'flat', brow: [-3.6, -3.6], blush: false, sparkle: 0, zzz: 3, sweat: false, steam: false },
  grumpy: { eyes: 'small', mouth: 'frown', brow: [-2.8, -6], blush: false, sparkle: 0, zzz: 0, sweat: true, steam: false },
  angry: { eyes: 'narrow', mouth: 'shout', brow: [-1.4, -6.6], blush: false, sparkle: 0, zzz: 0, sweat: false, steam: true },
};

// Hair silhouettes, head-local. Bro: messy spikes with a fringe of tips over the brow. Sis: side-swept bangs.
// Third value 1 = a sharp tuft tip (the point is doubled, so the smoothed outline keeps a point there).
const sharpen = (pts: number[][]): [number, number][] => {
  const res: [number, number][] = [];
  for (const q of pts) {
    res.push([q[0], q[1]]);
    if (q[2]) res.push([q[0], q[1]]);
  }
  return res;
};
const BRO_HAIR = sharpen([
  [-17.6, 3], [-19.5, -4], [-24.5, -10, 1], [-19.5, -14], [-20, -24.5, 1], [-11, -22.5], [-4, -31.5, 1], [2, -25],
  [12.5, -30, 1], [12.5, -23], [23, -20.5, 1], [19, -13], [22.5, -6, 1], [18.2, -2.5], [17.6, 3], [15, -4],
  [9.5, -0.5, 1], [6.5, -8], [-1, -2.5, 1], [-3, -9.5], [-10, -3.5, 1], [-12, -9], [-16.5, -2, 1],
]);
const SIS_HAIR: [number, number][] = [
  [16, 15], [20.5, 5], [20.2, -7], [15.8, -16.8], [8, -22], [0, -23.2], [-8, -21.8], [-15.4, -17], [-20, -7],
  [-20.5, 5], [-17.5, 15], [-14.8, 5], [-14.8, -3], [-10, -9.5], [-2, -9], [5, -6], [10.5, -1], [11.5, -7],
  [14.8, -3], [15, 6],
];
// Big high ponytail (behind the head), rising to the left and falling down the back.
const PONYTAIL: [number, number][] = [
  [-3, -19], [-7, -31], [-17, -35], [-26, -26], [-28.5, -11], [-25.5, 7], [-21.5, -8], [-18, -20], [-10.5, -24],
];

export function buildCoachShapes({ coach, pose, mood, view, physique: P, skeleton, prop, outfit = 'starter', band }: ShapeInput): CoachShapes {
  'worklet';
  const C = coachColors[coach];
  const W = wearFor(coach, outfit);
  const bandColor = band ? coachColors.bands[band] : C.band;
  const out = coachColors.outline;
  const ink = coachColors.ink;
  const side = view === 'side';
  const bro = coach === 'bro';

  // Droop: the head sinks, and in side view the back rounds forward.
  const drooped = side ? { ...pose, spine: pose.spine - 10 * P.droop, head: pose.head - 6 * P.droop } : pose;
  const s: Solved = solve(drooped, view, {
    shoulder: Math.max(4, P.chest - P.arm * 0.7),
    hip: Math.max(3, P.waist - P.leg * 0.75),
    neck: BONES.neck * (1 - 0.6 * P.droop),
  });
  const { p, a } = s;
  const up = dir(a.spine);
  const right = dir(a.spine - 90);
  const body: Shape[] = [];
  const extras: Shape[] = [];
  const fill = (d: string, color: string, into: Shape[] = body) => into.push({ d, fill: color });
  const line = (d: string, color: string, width: number, into: Shape[] = body) =>
    into.push({ d, fill: 'none', stroke: color, width });
  /** Outlined, cel-shaded part. `build(true)` = the lit inset. No shade colour = flat fill. */
  const part = (build: (lit: boolean) => string, color: string, shade?: string) => {
    const d = build(false);
    line(d, out, OUTLINE * 2);
    if (shade) {
      fill(d, shade);
      fill(build(true), color);
    } else fill(d, color);
  };
  const primPart = (list: Prim[], color: string, shade?: string) => part((lit) => prims(list, lit), color, shade);

  // Head-local frame: x right, y down, rotated with the head. Side view faces +x.
  const th = (-(a.head - 180) * Math.PI) / 180;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const faceX = side ? 4 : 0;
  const H = (x: number, y: number): Vec => ({ x: p.head.x + x * cs - y * sn, y: p.head.y + x * sn + y * cs });
  const h = (x: number, y: number) => pt(H(x, y));
  const f = (x: number, y: number) => h(x + faceX, y); // face features follow the facing direction
  const rotDeg = n1((th * 180) / Math.PI);
  const ell = (x: number, y: number, rx: number, ry: number) =>
    `M${f(x - rx, y)}A${n1(rx)} ${n1(ry)} ${rotDeg} 1 0 ${f(x + rx, y)}A${n1(rx)} ${n1(ry)} ${rotDeg} 1 0 ${f(x - rx, y)}Z`;
  const R = BONES.headRadius;
  /** Head-local polygon; lit = shrunk towards (cx, cy) and nudged to the light. */
  const hairPoly = (pts: [number, number][], dx: number, smooth: boolean, cx: number, cy: number) => (lit: boolean) => {
    const k = lit ? 0.9 : 1;
    const world: Vec[] = [];
    for (let i = 0; i < pts.length; i++) {
      const x = cx + (pts[i][0] + dx - cx) * k + (lit ? -0.8 : 0);
      const y = cy + (pts[i][1] - cy) * k + (lit ? -0.8 : 0);
      world.push(H(x, y));
    }
    return poly(world, smooth);
  };

  // ---- limbs -------------------------------------------------------------
  // Clothes follow the flesh (and stretch on buff); on a skeleton they hang loose around the bones.
  const looseArm = 3.4;
  const looseLeg = 4;
  const arm = (L: boolean, far: boolean) => {
    const sh = L ? p.shoulderL : p.shoulderR;
    const el = L ? p.elbowL : p.elbowR;
    const wr = L ? p.wristL : p.wristR;
    const fa = L ? a.foreL : a.foreR;
    const hand = add(wr, dir(fa), 1.4);
    const cloth = far ? W.topShade : W.top;
    if (prop === 'dumbbell') {
      if (side) primPart([[hand, 5]], coachColors.iron);
      else {
        const across = dir(fa + 90);
        primPart(
          [
            [add(hand, across, -6.5), add(hand, across, 6.5), 1.3, 1.3],
            [add(hand, across, -7), add(hand, across, -4.6), 3.8, 3.8],
            [add(hand, across, 4.6), add(hand, across, 7), 3.8, 3.8],
          ],
          coachColors.iron,
        );
      }
    }
    const handR = skeleton ? 2.8 : Math.max(3.4, P.arm * 0.8 + 1.5);
    if (skeleton) {
      primPart(
        [[sh, el, 1.9, 1.7], [el, wr, 1.7, 1.5], [el, 2.6], [sh, W.sleeves === 'none' ? 3.1 : 0], [W.gloves ? sh : hand, W.gloves ? 0 : handR]],
        far ? coachColors.boneShade : coachColors.bone,
        far ? undefined : coachColors.boneShade,
      );
    } else {
      primPart(
        [
          [sh, P.arm * 1.12 + P.bulge * 0.35 + 0.4],
          [sh, el, P.arm * 1.05, P.arm * 0.95],
          [mix(sh, el, 0.45), P.arm + P.bulge * 0.55],
          [el, wr, P.arm * 0.95, P.arm * 0.82],
          [mix(el, wr, 0.3), P.arm * 0.92 + P.bulge * 0.3],
        ],
        far ? C.skinShade : C.skin,
        far ? undefined : C.skinShade,
      );
    }
    const rU = skeleton ? looseArm : P.arm * 1.05 + 0.8;
    if (W.sleeves === 'long') {
      primPart(
        [
          [sh, rU + 0.5],
          [sh, el, rU, rU * 0.95],
          [mix(sh, el, 0.45), skeleton ? 0 : P.arm + P.bulge * 0.55 + 0.7],
          [el, mix(el, wr, 0.9), rU * 0.95, skeleton ? looseArm : P.arm * 0.82 + 0.9],
        ],
        cloth,
      );
      if (W.stripe) fill(capsule(sh, mix(el, wr, 0.85), 0.8, 0.8), W.stripe);
    } else if (W.sleeves === 'short') primPart([[sh, rU + 0.5], [sh, mix(sh, el, 0.42), rU + 0.1, rU]], cloth);
    if (W.gloves) {
      primPart([[mix(el, wr, 0.62), wr, (skeleton ? 1.6 : P.arm * 0.85) + 0.7, (skeleton ? 1.6 : P.arm * 0.82) + 0.7]], W.wraps ?? W.gloves);
      primPart([[add(hand, dir(fa), 0.8), skeleton ? 4.6 : Math.max(4.6, P.arm * 0.85 + 2.2)]], W.gloves);
      return;
    }
    if (W.sleeves !== 'long') {
      const rw = (skeleton ? 1.6 : P.arm * 0.84) + 1;
      primPart([[mix(el, wr, 0.6), mix(el, wr, 0.88), rw, rw]], bandColor);
    }
    // Fist last, so it sits in front of the wristband.
    if (!skeleton) primPart([[hand, handR]], far ? C.skinShade : C.skin);
  };

  const leg = (L: boolean, far: boolean) => {
    const hp = L ? p.hipL : p.hipR;
    const kn = L ? p.kneeL : p.kneeR;
    const an = L ? p.ankleL : p.ankleR;
    const toe = L ? p.toeL : p.toeR;
    const cloth = far ? W.bottomShade : W.bottom;
    const shade = far ? undefined : W.bottomShade;
    if (skeleton) {
      primPart([[hp, kn, 2.1, 1.9], [kn, an, 1.9, 1.7], [kn, 2.8]], far ? coachColors.boneShade : coachColors.bone, far ? undefined : coachColors.boneShade);
    } else if (W.legs === 'shorts' || W.legs === 'trunks') {
      primPart(
        [
          [hp, kn, P.leg * 1.1, P.leg * 0.95],
          [mix(hp, kn, 0.4), P.leg * 1.05 + P.bulge * 0.45],
          [kn, an, P.leg * 0.95, P.leg * 0.72],
          [mix(kn, an, 0.3), P.leg * 0.9 + P.bulge * 0.3],
        ],
        far ? C.skinShade : C.skin,
        far ? undefined : C.skinShade,
      );
    }
    const rT = skeleton ? looseLeg : P.leg * 1.1 + 0.8;
    const rS = skeleton ? looseLeg - 0.4 : P.leg * 0.95 + 0.7;
    // Outer edge of the leg (front view) for the side stripe.
    const legDir = { x: kn.x - hp.x, y: kn.y - hp.y };
    const len = Math.hypot(legDir.x, legDir.y) || 1;
    let outer = { x: -legDir.y / len, y: legDir.x / len };
    if ((L && outer.x > 0) || (!L && outer.x < 0)) outer = { x: -outer.x, y: -outer.y };
    if (W.legs === 'long' || W.legs === 'flared') {
      const end = W.legs === 'flared' ? rS + 2.4 : skeleton ? rS : P.leg * 0.72 + 0.7;
      primPart(
        [
          [hp, kn, rT, rS],
          [mix(hp, kn, 0.4), skeleton ? 0 : P.leg * 1.05 + P.bulge * 0.45 + 0.7],
          [kn, mix(kn, an, 0.95), rS, end],
        ],
        cloth,
        shade,
      );
      if (W.stripe) fill(capsule(hp, mix(kn, an, 0.9), 0.8, 0.8), W.stripe);
      if (W.legStripe === 'curve') {
        // Leggings: a swoosh from the outer hip across the knee to the outer ankle.
        const o = side ? 0 : 1;
        line(
          `M${pt(add(mix(hp, kn, 0.1), outer, rT * 0.7 * o))}Q${pt(add(kn, outer, -rS * 0.6 * o))} ${pt(add(mix(kn, an, 0.85), outer, end * 0.6 * o))}`,
          W.accent ?? C.accent,
          1.5,
        );
      }
    } else {
      const trunks = W.legs === 'trunks';
      const r0 = rT + (trunks ? 1.6 : 1.2);
      const r1 = rT + (trunks ? 1.4 : 1);
      const end = mix(hp, kn, trunks ? 0.62 : 0.86);
      primPart([[hp, end, r0, r1]], cloth, shade);
      if (W.legStripe === 'side') fill(capsule(add(hp, outer, side ? 0 : r0 - 1.2), add(end, outer, side ? 0 : r1 - 1.2), 1, 1), W.accent ?? C.accent);
    }
    if (W.socks) primPart([[mix(kn, an, 0.35), an, skeleton ? 2.6 : P.leg * 0.8 + 0.6, skeleton ? 2.6 : P.leg * 0.72 + 0.6]], W.socks);
    // Chunky sneaker: dark upper, white sole, accent panel.
    const footDir = { x: toe.x - an.x, y: toe.y - an.y };
    const fl = Math.hypot(footDir.x, footDir.y) || 1;
    let down = { x: -footDir.y / fl, y: footDir.x / fl };
    if (down.y < 0 && side) down = { x: -down.x, y: -down.y };
    if (!side) down = { x: 0, y: 1 };
    line(capsule(an, toe, 4.2, 4.6), out, OUTLINE * 2);
    fill(capsule(an, toe, 4.2, 4.6), C.shoe);
    fill(capsule(add(an, down, 2.5), add(toe, down, 2.5), 2, 2.3), C.sole);
    fill(capsule(add(mix(an, toe, 0.3), down, -0.8), add(mix(an, toe, 0.75), down, -0.4), 1.4, 1.6), C.accent);
  };

  const pelvisWear = () => {
    if (skeleton) primPart([[p.hipL, p.hipR, 3.4, 3.4]], coachColors.bone);
    const r = skeleton ? looseLeg + 0.6 : P.leg * 1.1 + 1.4;
    if (side) primPart([[p.pelvis, skeleton ? 5.5 : P.waist * 0.85 + 1]], W.bottom);
    else primPart([[p.hipL, p.hipR, r, r]], W.bottom);
  };

  const cape = () => {
    if (!W.cape) return;
    const back = side ? -1 : 0;
    const top = add(p.chest, up, 1);
    const w = side ? 3 : Math.max(P.chest, 9) + 1;
    const len = 30;
    const TL = add(top, right, back * 2 - w);
    const TR = add(top, right, back * 2 + w);
    const BL = add(add(top, up, -len), right, back * 9 - w - 5);
    const BR = add(add(top, up, -len), right, back * 4 + w + 5);
    const mid = add(add(top, up, -len + 2), right, back * 6);
    part(
      () =>
        `M${pt(TL)}L${pt(TR)}Q${pt(add(mix(TR, BR, 0.5), right, 2))} ${pt(BR)}Q${pt(mix(BR, mid, 0.5))} ${pt(mid)}Q${pt(mix(mid, BL, 0.5))} ${pt(BL)}Q${pt(add(mix(TL, BL, 0.5), right, -2))} ${pt(TL)}Z`,
      W.cape,
    );
  };

  /** Torso trapezoid from the shoulder line down to `toT` (0 = chest, 1 = below the pelvis). */
  const torsoPath = (cw: number, ww: number, toT: number, hem: number) => (lit: boolean) => {
    const k = lit ? 1.4 : 0;
    const lean = side ? cw * 0.15 : 0; // chest sits a little forward of the spine in profile
    const c = add(add(p.chest, right, lean - k * 0.5), up, -k * 0.6);
    const base = mix(p.chest, p.pelvis, toT);
    const SL = add(add(c, right, -cw + k), up, -1.5);
    const SR = add(add(c, right, cw - k), up, -1.5);
    const bw = cw + (ww - cw) * Math.min(1, toT);
    const HL = add(add(base, right, -bw + k), up, hem + k);
    const HR = add(add(base, right, bw - k * 1.6), up, hem + k);
    const sideOut = skeleton ? -0.5 : (P.chest - P.waist) * 0.15 + 1;
    return (
      `M${pt(SL)}Q${pt(add(c, up, 3.5 - k))} ${pt(SR)}` +
      `Q${pt(add(mix(SR, HR, 0.45), right, sideOut))} ${pt(HR)}` +
      `Q${pt(add(base, up, hem - 2 + k))} ${pt(HL)}` +
      `Q${pt(add(mix(SL, HL, 0.45), right, -sideOut))} ${pt(SL)}Z`
    );
  };

  const torso = () => {
    if (skeleton) primPart([[p.pelvis, p.neck, 1.8, 1.6]], coachColors.bone);
    // A skeleton's top hangs off the shoulders like a sack.
    const cw = skeleton ? (side ? 6.5 : 9.5) : side ? P.chest * 0.72 : P.chest;
    const ww = skeleton ? (side ? 8 : 10.5) : side ? P.waist * 0.85 : P.waist;
    const hem = skeleton ? -4 : -2.5;
    if (W.crop) {
      // Midriff under a crop top.
      if (!skeleton) part(torsoPath(cw, ww, 1, -2.5), C.skin, C.skinShade);
      part(torsoPath(cw, ww, 0.5, 0), W.top, W.topShade);
    } else part(torsoPath(cw, ww, 1, hem), W.top, W.topShade);
    if (side || !W.deco) return;
    // Chest decoration in torso units; it stretches with the chest.
    const k = skeleton ? 0.85 : Math.max(0.8, P.chest / 12);
    const tc = mix(p.pelvis, p.chest, W.crop ? 0.68 : 0.45);
    const T = (x: number, y: number) => pt(add(add(tc, right, x * k), up, -y * k));
    const accent = W.accent ?? coachColors.teeth;
    switch (W.deco) {
      case 'logo': // the FitFlow "F": slanted stem + two bars
        fill(
          `M${T(-2.6, 4)}L${T(-0.6, 4)}L${T(1, -3.6)}L${T(-1, -3.6)}Z` +
            `M${T(-1, -3.6)}L${T(4.2, -3.6)}L${T(3.6, -2)}L${T(-1.4, -2)}Z` +
            `M${T(-0.4, -0.9)}L${T(3, -0.9)}L${T(2.5, 0.6)}L${T(-0.7, 0.6)}Z`,
          accent,
        );
        break;
      case 'zip':
        line(`M${pt(add(p.chest, up, 1))}L${pt(add(p.pelvis, up, hem))}`, W.stripe ?? accent, 1.1);
        break;
      case 'number':
        line(`M${T(-3, -4.5)}L${T(3, -4.5)}L${T(-0.8, 4.5)}`, accent, 2.2);
        break;
      case 'bib':
        fill(`M${T(-5, -3.6)}L${T(5, -3.6)}L${T(5, 3.6)}L${T(-5, 3.6)}Z`, accent);
        line(`M${T(-2.6, -0.8)}L${T(2.6, -0.8)}M${T(-2.6, 1.4)}L${T(1, 1.4)}`, ink, 1.1);
        break;
      case 'emblem':
        fill(`M${T(1.2, -5)}L${T(-3, 0.6)}L${T(-0.2, 0.6)}L${T(-1.2, 5)}L${T(3, -0.8)}L${T(0.2, -0.8)}Z`, accent);
        break;
    }
  };

  const neck = () => {
    if (W.hood) {
      // Hood folded behind the neck, with accent drawstrings.
      const hw = (side ? 0.4 : 0.58) * (skeleton ? 9 : P.chest);
      primPart([[add(add(p.chest, right, -hw), up, 2.5), add(add(p.chest, right, hw), up, 2.5), 6, 6]], W.top, W.topShade);
    }
    if (skeleton) primPart([[p.chest, p.neck, 1.6, 1.6]], coachColors.bone);
    else {
      const base = mix(p.chest, p.neck, 0.35);
      primPart(
        [
          [base, mix(base, p.shoulderL, 0.8), P.traps * 0.55, P.traps * 0.3],
          [base, mix(base, p.shoulderR, 0.8), P.traps * 0.55, P.traps * 0.3],
          [add(p.chest, up, -1), p.neck, P.neck * 1.1, P.neck],
        ],
        W.sleeves === 'none' ? C.skin : W.top,
      );
    }
    if (W.hood && !side) {
      const s0 = add(p.chest, up, -0.5);
      line(`M${pt(add(s0, right, -2.2))}L${pt(add(add(s0, right, -2.6), up, -6))}M${pt(add(s0, right, 2.2))}L${pt(add(add(s0, right, 2.6), up, -6))}`, W.accent ?? C.accent, 1);
    }
  };

  // ---- head --------------------------------------------------------------
  const hairBack = () => {
    if (bro) return;
    part(hairPoly(PONYTAIL, side ? 0 : 0, true, -18, -14), C.hair, C.hairShade);
    line(`M${h(-16, -30)}Q${h(-24.5, -24)} ${h(-24.5, -8)}`, C.hairShade, 1.2); // ponytail strand
  };

  const head = () => {
    const ears: Prim[] = side ? [[H(-5, 2.5), 3.4]] : [[H(-16.5, 3), 3.8], [H(16.5, 3), 3.8]];
    if (skeleton) primPart([[p.head, R - 0.5], [H(-5 + faceX, 12), H(5 + faceX, 12), 4.8, 4.8]], coachColors.bone, coachColors.boneShade);
    else primPart([[p.head, R], ...ears], C.skin, C.skinShade);
    if (!side && !skeleton) {
      // Hollow cheeks: thin shaded crescents that widen with `cheek`.
      let d = '';
      for (const sx of [-1, 1]) {
        const k = P.cheek * 3;
        d += `M${f(sx * 10.5, 4)}Q${f(sx * 13.5, 8.5)} ${f(sx * 10, 13)}Q${f(sx * (13.5 - k), 8.5)} ${f(sx * 10.5, 4)}Z`;
      }
      fill(d, C.skinShade);
    }
    if (bro) {
      part(hairPoly(BRO_HAIR, side ? -2 : 0, true, 0, -14), C.hair, C.hairShade);
      line(`M${h(-12, -18)}Q${h(-8, -14)} ${h(-9, -10)}M${h(0, -22)}Q${h(4, -17)} ${h(2, -12)}M${h(12, -20)}Q${h(15, -15)} ${h(12, -10.5)}`, C.hairShade, 1.4);
    } else {
      part(hairPoly(SIS_HAIR, side ? -2 : 0, true, 0, -10), C.hair, C.hairShade);
      if (!side) line(`M${h(16.5, -9)}Q${h(18.8, 2)} ${h(16.8, 11)}`, C.accent, 1.5); // purple streak
      // Scrunchie on top of the ponytail.
      primPart([[side ? H(-6, -20) : H(-5, -21), 3.4]], coachColors.sis.scrunchie);
    }
  };

  const face = () => {
    const F = FACES[mood];
    const eyeColor = skeleton ? coachColors.bone : ink;
    const browColor = skeleton ? ink : C.hairShade;
    if (skeleton) {
      fill(ell(-6.8, 3.4, 4.6, 5.2) + ell(6.8, 3.4, 4.6, 5.2), ink);
      fill(`M${f(-1.4, 9.2)}L${f(1.4, 9.2)}L${f(0, 7)}Z`, ink);
    }
    let brows = '';
    let eyes = '';
    let shine = '';
    let strokes = '';
    let blush = '';
    for (const sx of [-1, 1]) {
      const ex = sx * 6.8;
      brows += `M${f(sx * 3, F.brow[0])}Q${f(sx * 6.2, F.brow[0] + (F.brow[1] - F.brow[0]) * 0.5 - 1.2)} ${f(sx * 9.6, F.brow[1])}`;
      const kind = F.eyes === 'wink' ? (sx < 0 ? 'open' : 'smile') : F.eyes;
      switch (kind) {
        case 'open':
        case 'small': {
          const ry = kind === 'small' ? 3.6 : 4.8;
          if (skeleton) eyes += circle(H(ex + faceX, 3.4), 1.7);
          else {
            eyes += ell(ex, 3.4, 3.5, ry);
            shine += circle(H(ex + faceX + 1.2, 1.2), 1.6) + circle(H(ex + faceX - 1.1, 5.8), 0.7);
          }
          break;
        }
        case 'smile':
          strokes += `M${f(ex - 3, 4)}Q${f(ex, -0.4)} ${f(ex + 3, 4)}`;
          break;
        case 'calm':
          strokes += `M${f(ex - 3, 3)}Q${f(ex, 5.8)} ${f(ex + 3, 3)}`;
          break;
        case 'sleepy':
          eyes += `M${f(ex - 2.8, 2.6)}L${f(ex + 2.8, 2.6)}Q${f(ex + 2.8, 6.6)} ${f(ex, 6.6)}Q${f(ex - 2.8, 6.6)} ${f(ex - 2.8, 2.6)}Z`;
          strokes += `M${f(ex - 3.3, 2.6)}L${f(ex + 3.3, 2.6)}`;
          break;
        case 'narrow': {
          const hi = 2 + (sx > 0 ? 1.4 : 0);
          const lo = 2 + (sx > 0 ? 0 : 1.4);
          eyes += `M${f(ex - 2.9, hi)}L${f(ex + 2.9, lo)}Q${f(ex + 2.5, 6)} ${f(ex, 6)}Q${f(ex - 2.5, 6)} ${f(ex - 2.9, hi)}Z`;
          break;
        }
      }
      if (F.blush && !skeleton) blush += ell(sx * 10.5, 8.6, 2.8, 1.7);
    }
    line(brows, browColor, 2.4);
    fill(eyes || EMPTY, eyeColor);
    fill(shine || EMPTY, coachColors.shine);
    line(strokes || EMPTY, eyeColor, 2.2);
    fill(blush || EMPTY, coachColors.blush);
    switch (F.mouth) {
      case 'grin':
        fill(`M${f(-5.8, 9.4)}Q${f(0, 10.6)} ${f(5.8, 9.4)}Q${f(5.4, 17.5)} ${f(0, 17.5)}Q${f(-5.4, 17.5)} ${f(-5.8, 9.4)}Z`, coachColors.mouth);
        fill(ell(0, 15.4, 3.2, 1.8), coachColors.tongue);
        break;
      case 'open':
        fill(`M${f(-4.6, 9.8)}Q${f(0, 10.8)} ${f(4.6, 9.8)}Q${f(4.2, 15.6)} ${f(0, 15.6)}Q${f(-4.2, 15.6)} ${f(-4.6, 9.8)}Z`, coachColors.mouth);
        fill(ell(0, 14, 2.5, 1.3), coachColors.tongue);
        break;
      case 'smile':
        fill(`M${f(-4.6, 10)}Q${f(0, 15.5)} ${f(4.6, 10)}Q${f(0, 11.8)} ${f(-4.6, 10)}Z`, coachColors.mouth);
        break;
      case 'soft':
        line(`M${f(-3.4, 11)}Q${f(0, 13.4)} ${f(3.4, 11)}`, coachColors.mouth, 1.8);
        break;
      case 'flat':
        line(`M${f(-3.4, 12.4)}L${f(3.4, 11.8)}`, coachColors.mouth, 1.8);
        break;
      case 'frown':
        line(`M${f(-4, 13.6)}Q${f(0, 10)} ${f(4, 13.6)}`, coachColors.mouth, 1.9);
        break;
      case 'shout':
        fill(`M${f(-5, 10.2)}Q${f(0, 8.8)} ${f(5, 10.2)}Q${f(5.4, 16.2)} ${f(0, 16.2)}Q${f(-5.4, 16.2)} ${f(-5, 10.2)}Z`, coachColors.mouth);
        fill(`M${f(-4, 10.4)}Q${f(0, 9.4)} ${f(4, 10.4)}L${f(3.8, 12.1)}Q${f(0, 11.4)} ${f(-3.8, 12.1)}Z`, coachColors.teeth);
        break;
    }
    if (skeleton) line(`M${f(-2, 13.6)}L${f(-2, 16)}M${f(2, 13.6)}L${f(2, 16)}`, ink, 1);
  };

  const extrasFor = () => {
    const F = FACES[mood];
    const star = (x: number, y: number, r: number) =>
      `M${h(x, y - r)}Q${h(x, y)} ${h(x + r, y)}Q${h(x, y)} ${h(x, y + r)}Q${h(x, y)} ${h(x - r, y)}Q${h(x, y)} ${h(x, y - r)}Z`;
    const SPARKLES: [number, number, number][] = [[22, -19, 5], [-22, -14, 3.4]];
    for (let i = 0; i < F.sparkle; i++) extras.push({ d: star(...SPARKLES[i]), fill: C.accent });
    const ZS: [number, number, number][] = [[18, -21, 3.2], [22.5, -27, 4], [28, -34, 4.8]];
    for (let i = 0; i < F.zzz; i++) {
      const [x, y, w] = ZS[i];
      line(`M${h(x, y)}L${h(x + w, y)}L${h(x, y + w)}L${h(x + w, y + w)}`, coachColors.zzz, 1.6, extras);
    }
    if (F.sweat) {
      const [x, y] = [18, -8];
      extras.push({
        d: `M${h(x, y - 4.8)}Q${h(x + 3, y - 0.5)} ${h(x + 2.7, y + 1.2)}A2.7 2.7 0 1 1 ${h(x - 2.7, y + 1.2)}Q${h(x - 3, y - 0.5)} ${h(x, y - 4.8)}Z`,
        fill: coachColors.sweat,
      });
    }
    if (F.steam) {
      for (const sx of [-1, 1]) {
        const c = (dx: number, dy: number, r: number) => circle(H(sx * (22 + dx), -17 + dy), r);
        extras.push({ d: c(0, 0, 3.2) + c(2.6, -3.4, 2.5) + c(-0.6, -6, 1.9), fill: coachColors.steam });
      }
    }
  };

  const spider = () => {
    // Cartoon neglect: a little spider dangling from the skull.
    line(`M${h(16, -8)}L${h(22, 9)}M${h(19.5, 7.5)}L${h(24.5, 10.5)}M${h(24.5, 7.5)}L${h(19.5, 10.5)}`, coachColors.cobweb, 0.8);
    fill(circle(H(22, 9.5), 1.9), coachColors.cobweb);
  };

  // ---- draw order --------------------------------------------------------
  cape();
  hairBack();
  if (side) {
    arm(false, true);
    leg(false, true);
    leg(true, false);
    pelvisWear();
    torso();
    neck();
    head();
    face();
    arm(true, false);
  } else {
    leg(true, false);
    leg(false, false);
    pelvisWear();
    torso();
    // Arms before the head: hanging arms must not cover the chin. Raised-arm poses keep the hands clear of it.
    arm(true, false);
    arm(false, false);
    neck();
    head();
    face();
  }
  if (skeleton) spider();
  extrasFor();
  return { body, extras };
}
