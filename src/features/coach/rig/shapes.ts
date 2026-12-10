/**
 * Pure drawing geometry for the coaches: (coach, pose, mood, physique) → flat SVG paths.
 * Consumed by the React Native components (per frame, as a worklet) and by the offline preview script.
 * Flat fills with no outlines: overlapping shapes of one color merge into one silhouette, so muscles are
 * just circles on the limb capsules. Head features are authored in head-local units (radius 17, y down).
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
  buff: { arm: 6, leg: 6, chest: 19, waist: 10.5, bulge: 3.6, neck: 6.5, traps: 6.5, droop: 0, cheek: 0 },
  fit: { arm: 3.6, leg: 4.4, chest: 11, waist: 8.5, bulge: 1, neck: 3.4, traps: 0, droop: 0, cheek: 0 },
  lean: { arm: 2.9, leg: 3.7, chest: 9.5, waist: 7.4, bulge: 0.3, neck: 2.8, traps: 0, droop: 0.35, cheek: 0.35 },
  skinny: { arm: 2.1, leg: 2.8, chest: 8, waist: 6.2, bulge: 0, neck: 2.1, traps: 0, droop: 0.8, cheek: 1 },
  skeleton: { arm: 1.9, leg: 1.9, chest: 8.5, waist: 6.5, bulge: 0, neck: 1.6, traps: 0, droop: 0.5, cheek: 0 },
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
  band?: BandId | null;
};

type Wear = {
  top: string;
  topShade: string;
  sleeves: 'none' | 'short' | 'long';
  bottom: string;
  bottomShade: string;
  legs: 'shorts' | 'trunks' | 'long' | 'flared';
  stripe?: string;
  socks?: string;
  gloves?: string;
  wraps?: string;
  cape?: string;
  accent?: string;
  deco?: 'zip' | 'number' | 'bib' | 'emblem';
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
      // Starter kit: bro in a tank and shorts, sis in a tee and leggings.
      const C = coachColors[coach];
      return { top: C.top, topShade: C.topShade, bottom: C.bottom, bottomShade: C.bottomShade, sleeves: coach === 'bro' ? 'none' : 'short', legs: coach === 'bro' ? 'shorts' : 'long' };
    }
  }
}

const EMPTY = 'M0 0';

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

type Face = {
  eyes: 'open' | 'smile' | 'half' | 'sleepy' | 'small' | 'narrow';
  mouth: 'grin' | 'smirk' | 'smile' | 'soft' | 'flat' | 'frown' | 'shout';
  brow: [number, number]; // inner, outer y
  blush: boolean;
  sparkle: number;
  zzz: number;
  sweat: boolean;
  steam: boolean;
};

// 'gone' (the gravestone) is drawn by rig/grave.ts.
const FACES: Record<LiveMood, Face> = {
  hyped: { eyes: 'smile', mouth: 'grin', brow: [-6.8, -7.4], blush: true, sparkle: 2, zzz: 0, sweat: false, steam: false },
  proud: { eyes: 'smile', mouth: 'smirk', brow: [-6.2, -7.4], blush: true, sparkle: 1, zzz: 0, sweat: false, steam: false },
  happy: { eyes: 'open', mouth: 'smile', brow: [-5.8, -6.4], blush: true, sparkle: 0, zzz: 0, sweat: false, steam: false },
  chill: { eyes: 'half', mouth: 'soft', brow: [-4.8, -4.8], blush: false, sparkle: 0, zzz: 1, sweat: false, steam: false },
  bored: { eyes: 'sleepy', mouth: 'flat', brow: [-3.6, -3.6], blush: false, sparkle: 0, zzz: 3, sweat: false, steam: false },
  grumpy: { eyes: 'small', mouth: 'frown', brow: [-3, -6.2], blush: false, sparkle: 0, zzz: 0, sweat: true, steam: false },
  angry: { eyes: 'narrow', mouth: 'shout', brow: [-1.6, -6.8], blush: false, sparkle: 0, zzz: 0, sweat: false, steam: true },
};

export function buildCoachShapes({ coach, pose, mood, view, physique: P, skeleton, prop, outfit = 'starter', band }: ShapeInput): CoachShapes {
  'worklet';
  const C = coachColors[coach];
  const W = wearFor(coach, outfit);
  const bandColor = band ? coachColors.bands[band] : C.band;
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
  const fill = (d: string, color: string) => body.push({ d, fill: color });
  const line = (d: string, color: string, width: number, into: Shape[] = body) =>
    into.push({ d, fill: 'none', stroke: color, width });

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
  // Region of a circle (radius r) between two chords: y1 at x=±.., wraps like a band. Top/bottom edges bow down by `bow`.
  const bandShape = (y1: number, y2: number, r: number, bow: number) => {
    const x1 = Math.sqrt(Math.max(0, r * r - y1 * y1));
    const x2 = Math.sqrt(Math.max(0, r * r - y2 * y2));
    const rr = n1(r);
    return `M${h(-x1, y1)}Q${h(0, y1 + bow)} ${h(x1, y1)}A${rr} ${rr} 0 0 1 ${h(x2, y2)}Q${h(0, y2 + bow)} ${h(-x2, y2)}A${rr} ${rr} 0 0 1 ${h(-x1, y1)}Z`;
  };
  const cap = (yl: number, yr: number, r: number, bowX: number, bowY: number) => {
    const xl = -Math.sqrt(Math.max(0, r * r - yl * yl));
    const xr = Math.sqrt(Math.max(0, r * r - yr * yr));
    return `M${h(xl, yl)}A${n1(r)} ${n1(r)} 0 0 1 ${h(xr, yr)}Q${h(bowX, bowY)} ${h(xl, yl)}Z`;
  };

  // ---- limbs -------------------------------------------------------------
  // Clothes follow the flesh (and stretch on buff); on a skeleton they hang loose around the bones.
  const looseArm = 3.3;
  const looseLeg = 3.9;
  const arm = (L: boolean, far: boolean) => {
    const sh = L ? p.shoulderL : p.shoulderR;
    const el = L ? p.elbowL : p.elbowR;
    const wr = L ? p.wristL : p.wristR;
    const fa = L ? a.foreL : a.foreR;
    const skin = far ? C.skinShade : C.skin;
    const bone = far ? coachColors.boneShade : coachColors.bone;
    const cloth = far ? W.topShade : W.top;
    const hand = add(wr, dir(fa), 1.2);
    if (prop === 'dumbbell') {
      if (side) fill(circle(hand, 4.6), coachColors.iron);
      else {
        const across = dir(fa + 90);
        fill(capsule(add(hand, across, -6), add(hand, across, 6), 1.2, 1.2), coachColors.iron);
        fill(capsule(add(hand, across, -6.5), add(hand, across, -4.5), 3.6, 3.6), coachColors.iron);
        fill(capsule(add(hand, across, 4.5), add(hand, across, 6.5), 3.6, 3.6), coachColors.iron);
      }
    }
    if (skeleton) {
      fill(capsule(sh, el, 1.9, 1.7), bone);
      fill(capsule(el, wr, 1.7, 1.5), bone);
      fill(circle(el, 2.6), bone);
    } else {
      // In profile the near arm often crosses the face: a darker rim keeps skin-on-skin readable.
      if (side && !far) {
        fill(capsule(sh, el, P.arm * 1.05 + 0.9, P.arm * 0.95 + 0.9), C.skinShade);
        fill(capsule(el, wr, P.arm * 0.95 + 0.9, P.arm * 0.8 + 0.9), C.skinShade);
        fill(circle(hand, Math.max(2.7, P.arm * 0.7 + 0.9) + 0.9), C.skinShade);
      }
      fill(capsule(sh, el, P.arm * 1.05, P.arm * 0.95), skin);
      fill(circle(mix(sh, el, 0.45), P.arm + P.bulge * 0.55), skin);
      fill(capsule(el, wr, P.arm * 0.95, P.arm * 0.8), skin);
      fill(circle(mix(el, wr, 0.3), P.arm * 0.9 + P.bulge * 0.3), skin);
    }
    const rU = skeleton ? looseArm : P.arm * 1.05 + 0.8;
    if (W.sleeves === 'long') {
      fill(capsule(sh, el, rU, rU * 0.95), cloth);
      if (!skeleton) fill(circle(mix(sh, el, 0.45), P.arm + P.bulge * 0.55 + 0.7), cloth);
      fill(capsule(el, mix(el, wr, 0.9), rU * 0.95, skeleton ? looseArm : P.arm * 0.8 + 0.9), cloth);
      if (W.stripe) fill(capsule(sh, mix(el, wr, 0.85), 0.8, 0.8), W.stripe);
    } else if (W.sleeves === 'short') fill(capsule(sh, mix(sh, el, 0.42), rU + 0.1, rU), cloth);
    // Shoulder cap: bare deltoid (tank tops) or the sleeve's shoulder.
    const bare = W.sleeves === 'none';
    fill(circle(sh, skeleton ? (bare ? 3.1 : looseArm + 0.5) : P.arm * 1.1 + P.bulge * 0.35 + 0.6), bare ? (skeleton ? bone : skin) : cloth);
    if (W.gloves) {
      fill(capsule(mix(el, wr, 0.62), wr, (skeleton ? 1.6 : P.arm * 0.85) + 0.7, (skeleton ? 1.6 : P.arm * 0.8) + 0.7), W.wraps ?? W.gloves);
      fill(circle(add(hand, dir(fa), 0.8), skeleton ? 4.4 : Math.max(4.4, P.arm * 0.8 + 2.2)), W.gloves);
      return;
    }
    fill(circle(hand, skeleton ? 2.8 : Math.max(2.7, P.arm * 0.7 + 0.9)), skeleton ? bone : skin);
    if (!bro && W.sleeves !== 'long') {
      const rw = (skeleton ? 1.6 : P.arm * 0.82) + 0.5;
      fill(capsule(mix(el, wr, 0.72), mix(el, wr, 0.86), rw, rw), bandColor);
    }
  };

  const leg = (L: boolean, far: boolean) => {
    const hp = L ? p.hipL : p.hipR;
    const kn = L ? p.kneeL : p.kneeR;
    const an = L ? p.ankleL : p.ankleR;
    const toe = L ? p.toeL : p.toeR;
    const skin = far ? C.skinShade : C.skin;
    const cloth = far ? W.bottomShade : W.bottom;
    const bone = far ? coachColors.boneShade : coachColors.bone;
    if (skeleton) {
      fill(capsule(hp, kn, 2.1, 1.9), bone);
      fill(capsule(kn, an, 1.9, 1.7), bone);
      fill(circle(kn, 2.8), bone);
    } else {
      fill(capsule(hp, kn, P.leg * 1.1, P.leg * 0.95), skin);
      fill(circle(mix(hp, kn, 0.4), P.leg * 1.05 + P.bulge * 0.45), skin);
      fill(capsule(kn, an, P.leg * 0.95, P.leg * 0.7), skin);
      fill(circle(mix(kn, an, 0.3), P.leg * 0.9 + P.bulge * 0.3), skin);
    }
    const rT = skeleton ? looseLeg : P.leg * 1.1 + 0.8;
    const rS = skeleton ? looseLeg - 0.4 : P.leg * 0.95 + 0.7;
    if (W.legs === 'long' || W.legs === 'flared') {
      fill(capsule(hp, kn, rT, rS), cloth);
      if (!skeleton) fill(circle(mix(hp, kn, 0.4), P.leg * 1.05 + P.bulge * 0.45 + 0.7), cloth);
      fill(capsule(kn, mix(kn, an, 0.95), rS, W.legs === 'flared' ? rS + 2.4 : skeleton ? rS : P.leg * 0.7 + 0.7), cloth);
      if (W.stripe) fill(capsule(hp, mix(kn, an, 0.9), 0.8, 0.8), W.stripe);
    } else {
      const trunks = W.legs === 'trunks';
      fill(capsule(hp, mix(hp, kn, trunks ? 0.62 : 0.5), rT + (trunks ? 1.6 : 0.5), rT + (trunks ? 1.4 : 0.3)), cloth);
    }
    if (W.socks) fill(capsule(mix(kn, an, 0.35), an, skeleton ? 2.6 : P.leg * 0.8 + 0.6, skeleton ? 2.6 : P.leg * 0.7 + 0.6), W.socks);
    fill(capsule(an, toe, 2.9, 2.7), far ? coachColors.boneShade : coachColors.shoe);
  };

  const pelvisWear = () => {
    const r = skeleton ? looseLeg + 0.6 : P.leg * 1.1 + 1.3;
    if (side) fill(circle(p.pelvis, skeleton ? 5.5 : P.waist * 0.8 + 1), W.bottom);
    else fill(capsule(p.hipL, p.hipR, r, r), W.bottom);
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
    fill(`M${pt(TL)}L${pt(TR)}Q${pt(add(mix(TR, BR, 0.5), right, 2))} ${pt(BR)}Q${pt(mix(BR, mid, 0.5))} ${pt(mid)}Q${pt(mix(mid, BL, 0.5))} ${pt(BL)}Q${pt(add(mix(TL, BL, 0.5), right, -2))} ${pt(TL)}Z`, W.cape);
  };

  const torso = () => {
    if (skeleton) fill(capsule(p.pelvis, p.neck, 1.8, 1.6), coachColors.bone);
    // A skeleton's top hangs off the shoulders like a sack.
    const cw = skeleton ? (side ? 6.5 : 9.5) : side ? P.chest * 0.72 : P.chest;
    const ww = skeleton ? (side ? 8 : 10.5) : side ? P.waist * 0.85 : P.waist;
    const lean = side ? cw * 0.15 : 0; // chest sits a little forward of the spine in profile
    const c = add(p.chest, right, lean);
    const SL = add(add(c, right, -cw), up, -1.5);
    const SR = add(add(c, right, cw), up, -1.5);
    const hem = skeleton ? -4 : -2.5;
    const HL = add(add(p.pelvis, right, -ww), up, hem);
    const HR = add(add(p.pelvis, right, ww), up, hem);
    const sideOut = skeleton ? -0.5 : (P.chest - P.waist) * 0.15 + 1;
    fill(
      `M${pt(SL)}Q${pt(add(c, up, 3.5))} ${pt(SR)}` +
        `Q${pt(add(mix(SR, HR, 0.45), right, sideOut))} ${pt(HR)}` +
        `Q${pt(add(p.pelvis, up, hem - 2))} ${pt(HL)}` +
        `Q${pt(add(mix(SL, HL, 0.45), right, -sideOut))} ${pt(SL)}Z`,
      W.top,
    );
    if (side || !W.deco) return;
    // Chest decoration in torso units; it stretches with the chest.
    const k = skeleton ? 0.85 : Math.max(0.8, P.chest / 11);
    const tc = mix(p.pelvis, p.chest, 0.42);
    const T = (x: number, y: number) => pt(add(add(tc, right, x * k), up, -y * k));
    const accent = W.accent ?? coachColors.teeth;
    switch (W.deco) {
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
    if (skeleton) {
      fill(capsule(p.chest, p.neck, 1.6, 1.6), coachColors.bone);
      return;
    }
    const base = mix(p.chest, p.neck, 0.35);
    const trap = W.sleeves === 'none' ? C.skin : W.top;
    fill(capsule(base, mix(base, p.shoulderL, 0.8), P.traps * 0.55, P.traps * 0.3), trap);
    fill(capsule(base, mix(base, p.shoulderR, 0.8), P.traps * 0.55, P.traps * 0.3), trap);
    fill(capsule(add(p.chest, up, -1), p.neck, P.neck * 1.1, P.neck), C.skin);
  };

  // ---- head --------------------------------------------------------------
  const hairBack = () => {
    if (bro) return;
    // High ponytail, behind the head.
    if (side) {
      fill(`M${h(-4, -17)}Q${h(-20, -24)} ${h(-22, -6)}Q${h(-19, -16)} ${h(-8, -11)}Z`, C.hair);
      fill(capsule(H(-6, -15), H(-17, -18), 5, 4), C.hair);
    } else {
      fill(`M${h(0, -19)}Q${h(20, -31)} ${h(22, -6)}Q${h(21, 1)} ${h(16, 6)}Q${h(17, -12)} ${h(6, -14)}Z`, C.hair);
      fill(capsule(H(3, -17), H(9, -22), 4.4, 4.6), C.hair);
    }
  };

  const head = () => {
    const skinOrBone = skeleton ? coachColors.bone : C.skin;
    // Ears
    if (!skeleton) {
      if (side) fill(circle(H(-5, 2), 3.3), C.skinShade);
      else {
        fill(circle(H(-16.3, 2.5), 3.6), C.skin);
        fill(circle(H(16.3, 2.5), 3.6), C.skin);
      }
    }
    if (skeleton) {
      fill(circle(p.head, R - 0.5), skinOrBone);
      fill(capsule(H(-5 + faceX, 12), H(5 + faceX, 12), 4.8, 4.8), skinOrBone);
    } else fill(circle(p.head, R), skinOrBone);
    if (!side && !skeleton) {
      // Hollow cheeks: thin shaded crescents that widen with `cheek`.
      for (const sx of [-1, 1]) {
        const k = P.cheek * 3;
        fill(`M${f(sx * 10.5, 3)}Q${f(sx * 13.5, 7.5)} ${f(sx * 10, 12)}Q${f(sx * (13.5 - k), 7.5)} ${f(sx * 10.5, 3)}Z`, C.skinShade);
      }
    }
    // Hair, headband
    if (bro) {
      const hx = side ? 3 : 0;
      fill(cap(-9, -9, R + 1, hx, -11), C.hair);
      fill(circle(H(hx + 1, -17), 5.6), C.hair);
      fill(circle(H(hx - 6.5, -15.5), 4.6), C.hair);
      fill(circle(H(hx + 7.5, -15), 4.8), C.hair);
      fill(bandShape(-12.5, -8.2, R + 0.9, 1.6), bandColor);
      if (side) fill(`M${h(-15, -10)}Q${h(-22, -13)} ${h(-24, -6)}Q${h(-20, -8)} ${h(-16, -6)}Z`, bandColor);
    } else {
      fill(cap(side ? -7 : -5, side ? -4 : -9.5, R + 1.2, side ? 6 : 3, side ? -5 : -5.5), C.hair);
      if (!side) {
        fill(capsule(H(-15.8, -4), H(-15.2, 4), 2.2, 1.2), C.hair);
        fill(capsule(H(15.8, -6), H(15.3, 2), 1.9, 1), C.hair);
      }
      fill(bandShape(-14.3, -11, R + 0.8, 1.2), bandColor);
      fill(circle(side ? H(-6, -16) : H(3, -17.5), 2.7), bandColor);
    }
  };

  const face = () => {
    const F = FACES[mood];
    const eyeColor = skeleton ? coachColors.bone : ink;
    if (skeleton) {
      fill(ell(-6.2, 1.5, 4.3, 4.7), ink);
      fill(ell(6.2, 1.5, 4.3, 4.7), ink);
      fill(`M${f(-1.4, 7.6)}L${f(1.4, 7.6)}L${f(0, 5.4)}Z`, ink);
    }
    for (const sx of [-1, 1]) {
      const ex = sx * 6.2;
      // Brows (ink ridges; still there on the skull so the mood reads)
      line(`M${f(sx * 2.4, F.brow[0])}L${f(sx * 8.8, F.brow[1])}`, ink, 1.9);
      switch (F.eyes) {
        case 'open':
        case 'small': {
          const ry = F.eyes === 'small' ? 2.5 : 3.1;
          if (skeleton) fill(circle(H(ex + faceX, 1.8), 1.6), eyeColor);
          else {
            fill(ell(ex, 1.5, 2.4, ry), eyeColor);
            fill(circle(H(ex + faceX + 0.8, 0.3), 0.95), coachColors.shine);
          }
          break;
        }
        case 'smile':
          line(`M${f(ex - 2.7, 2.4)}Q${f(ex, -1.6)} ${f(ex + 2.7, 2.4)}`, eyeColor, 1.8);
          break;
        case 'half':
        case 'sleepy': {
          const top = F.eyes === 'half' ? 0.8 : 2;
          fill(`M${f(ex - 2.5, top)}L${f(ex + 2.5, top)}Q${f(ex + 2.5, 4.8)} ${f(ex, 4.8)}Q${f(ex - 2.5, 4.8)} ${f(ex - 2.5, top)}Z`, eyeColor);
          line(`M${f(ex - 3, top)}L${f(ex + 3, top)}`, skeleton ? eyeColor : ink, 1.4);
          break;
        }
        case 'narrow':
          fill(`M${f(ex - 2.6, 0.6 + (sx > 0 ? 1.2 : 0))}L${f(ex + 2.6, 0.6 + (sx > 0 ? 0 : 1.2))}Q${f(ex + 2.2, 4)} ${f(ex, 4)}Q${f(ex - 2.2, 4)} ${f(ex - 2.6, 0.6 + (sx > 0 ? 1.2 : 0))}Z`, eyeColor);
          break;
      }
      if (F.blush && !skeleton) fill(ell(sx * 10, 6.5, 2.6, 1.5), coachColors.blush);
    }
    switch (F.mouth) {
      case 'grin':
        fill(`M${f(-5.5, 7.8)}Q${f(0, 8.8)} ${f(5.5, 7.8)}Q${f(5.2, 15.5)} ${f(0, 15.5)}Q${f(-5.2, 15.5)} ${f(-5.5, 7.8)}Z`, ink);
        fill(ell(0, 13.4, 3, 1.6), coachColors.tongue);
        break;
      case 'smirk':
        line(`M${f(-4, 9.6)}Q${f(0.5, 12.8)} ${f(4.6, 8.2)}`, ink, 1.8);
        break;
      case 'smile':
        fill(`M${f(-4.6, 8.6)}Q${f(0, 15)} ${f(4.6, 8.6)}Q${f(0, 10.4)} ${f(-4.6, 8.6)}Z`, ink);
        break;
      case 'soft':
        line(`M${f(-3.2, 9.6)}Q${f(0, 11.8)} ${f(3.2, 9.6)}`, ink, 1.7);
        break;
      case 'flat':
        line(`M${f(-3.4, 10.8)}L${f(3.4, 10.2)}`, ink, 1.7);
        break;
      case 'frown':
        line(`M${f(-4, 12)}Q${f(0, 8.4)} ${f(4, 12)}`, ink, 1.8);
        break;
      case 'shout':
        fill(`M${f(-5, 9)}Q${f(0, 7.6)} ${f(5, 9)}Q${f(5.4, 14.6)} ${f(0, 14.6)}Q${f(-5.4, 14.6)} ${f(-5, 9)}Z`, ink);
        fill(`M${f(-4, 9.2)}Q${f(0, 8.2)} ${f(4, 9.2)}L${f(3.8, 10.9)}Q${f(0, 10.2)} ${f(-3.8, 10.9)}Z`, coachColors.teeth);
        break;
    }
    if (skeleton) line(`M${f(-2, 12.2)}L${f(-2, 14.6)}M${f(2, 12.2)}L${f(2, 14.6)}`, ink, 1);
  };

  const extrasFor = () => {
    const F = FACES[mood];
    const star = (x: number, y: number, r: number) =>
      `M${h(x, y - r)}Q${h(x, y)} ${h(x + r, y)}Q${h(x, y)} ${h(x, y + r)}Q${h(x, y)} ${h(x - r, y)}Q${h(x, y)} ${h(x, y - r)}Z`;
    const SPARKLES: [number, number, number][] = [[21, -17, 5], [-21, -12, 3.4]];
    for (let i = 0; i < F.sparkle; i++) extras.push({ d: star(...SPARKLES[i]), fill: coachColors.sparkle });
    const ZS: [number, number, number][] = [[17, -19, 3.2], [21.5, -25, 4], [27, -32, 4.8]];
    for (let i = 0; i < F.zzz; i++) {
      const [x, y, w] = ZS[i];
      line(`M${h(x, y)}L${h(x + w, y)}L${h(x, y + w)}L${h(x + w, y + w)}`, coachColors.zzz, 1.6, extras);
    }
    if (F.sweat) {
      const [x, y] = [17, -8];
      extras.push({
        d: `M${h(x, y - 4.8)}Q${h(x + 3, y - 0.5)} ${h(x + 2.7, y + 1.2)}A2.7 2.7 0 1 1 ${h(x - 2.7, y + 1.2)}Q${h(x - 3, y - 0.5)} ${h(x, y - 4.8)}Z`,
        fill: coachColors.sweat,
      });
    }
    if (F.steam) {
      for (const sx of [-1, 1]) {
        const c = (dx: number, dy: number, r: number) => circle(H(sx * (21 + dx), -15 + dy), r);
        extras.push({ d: c(0, 0, 3.2) + c(2.6, -3.4, 2.5) + c(-0.6, -6, 1.9), fill: coachColors.steam });
      }
    }
  };

  const spider = () => {
    // Cartoon neglect: a little spider dangling from the skull.
    line(`M${h(16, -8)}L${h(22, 9)}`, coachColors.cobweb, 0.7);
    line(`M${h(19.5, 7.5)}L${h(24.5, 10.5)}M${h(24.5, 7.5)}L${h(19.5, 10.5)}`, coachColors.cobweb, 0.9);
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
    neck();
    head();
    face();
    // After the head: raised arms would otherwise vanish behind it.
    arm(true, false);
    arm(false, false);
  }
  if (skeleton) spider();
  extrasFor();
  return { body, extras };
}
