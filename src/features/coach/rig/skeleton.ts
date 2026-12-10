/**
 * 2D coach skeleton and forward kinematics. Pure and worklet-safe (runs on the UI thread every frame).
 *
 * Units: 1 = 1/92 of a standing coach (head ≈ 37% of the height, like the reference sheet). y grows downwards (SVG), ground is y = 0 for grounded poses.
 * Angles in degrees, positive = counter-clockwise on screen. A bone's absolute angle is measured
 * from "pointing down": dir(0) = down, dir(90) = right (forward in side view), dir(180) = up.
 * Each joint angle is relative to its parent bone:
 *   spine = 180 + rot + spine (0 = upright)       neck/head chain on the spine
 *   arms  = spine + 180 + shoulder (0 = hanging)  elbow >= 0 bends the forearm forward
 *   legs  = rot + hip (0 = straight down)         knee <= 0 bends the shin backward
 *   foot  = shin + ankle (90 = flat, toes forward)
 * L/R: near/far limb in side view, screen-left/screen-right limb in front view.
 */

export type Vec = { x: number; y: number };
export type View = 'side' | 'front';

export type Pose = {
  x: number;
  y: number;
  rot: number;
  spine: number;
  neck: number;
  head: number;
  shoulderL: number;
  elbowL: number;
  shoulderR: number;
  elbowR: number;
  hipL: number;
  kneeL: number;
  ankleL: number;
  hipR: number;
  kneeR: number;
  ankleR: number;
};

export const JOINTS = [
  'pelvis',
  'chest',
  'neck',
  'head',
  'shoulderL',
  'elbowL',
  'wristL',
  'shoulderR',
  'elbowR',
  'wristR',
  'hipL',
  'kneeL',
  'ankleL',
  'toeL',
  'hipR',
  'kneeR',
  'ankleR',
  'toeR',
] as const;
export type Joint = (typeof JOINTS)[number];

export type Solved = {
  p: Record<Joint, Vec>;
  /** Absolute angles (see header) of the bones that the drawing needs. */
  a: { spine: number; head: number; upperL: number; upperR: number; foreL: number; foreR: number; thighL: number; thighR: number; shinL: number; shinR: number };
};

export const BONES = {
  spine: 23, // pelvis → chest (shoulder line)
  neck: 3, // chest → neck top
  head: 17, // neck top → head center (a short neck shows under the head)
  upperArm: 12.5,
  forearm: 11.5,
  thigh: 14.5,
  shin: 13.5,
  foot: 6,
  shoulder: 9, // half shoulder width (front view)
  hip: 5, // half hip width (front view)
  headRadius: 17,
} as const;

/** Physique-dependent proportions; defaults to BONES. */
export type RigOptions = { shoulder?: number; hip?: number; neck?: number };

export const ANGLE_KEYS = [
  'rot',
  'spine',
  'neck',
  'head',
  'shoulderL',
  'elbowL',
  'shoulderR',
  'elbowR',
  'hipL',
  'kneeL',
  'ankleL',
  'hipR',
  'kneeR',
  'ankleR',
] as const satisfies readonly (keyof Pose)[];

export const STAND: Pose = {
  x: 0,
  y: -30,
  rot: 0,
  spine: 0,
  neck: 0,
  head: 0,
  shoulderL: 0,
  elbowL: 0,
  shoulderR: 0,
  elbowR: 0,
  hipL: 0,
  kneeL: 0,
  ankleL: 90,
  hipR: 0,
  kneeR: 0,
  ankleR: 90,
};

export function dir(deg: number): Vec {
  'worklet';
  const r = (deg * Math.PI) / 180;
  return { x: Math.sin(r), y: Math.cos(r) };
}

function along(p: Vec, deg: number, len: number): Vec {
  'worklet';
  const d = dir(deg);
  return { x: p.x + d.x * len, y: p.y + d.y * len };
}

export function solve(pose: Pose, view: View = 'side', opts: RigOptions = {}): Solved {
  'worklet';
  const shoulderW = view === 'front' ? (opts.shoulder ?? BONES.shoulder) : 0;
  const hipW = view === 'front' ? (opts.hip ?? BONES.hip) : 0;
  const pelvis = { x: pose.x, y: pose.y };
  const spineA = 180 + pose.rot + pose.spine;
  const chest = along(pelvis, spineA, BONES.spine);
  const neckA = spineA + pose.neck;
  const neck = along(chest, neckA, opts.neck ?? BONES.neck);
  const headA = neckA + pose.head;
  const head = along(neck, headA, BONES.head);
  // Screen-left/right of the spine (measured from "up") and of the pelvis (measured from "down").
  const shoulderL = along(chest, spineA + 90, shoulderW);
  const shoulderR = along(chest, spineA - 90, shoulderW);
  const hipL = along(pelvis, pose.rot - 90, hipW);
  const hipR = along(pelvis, pose.rot + 90, hipW);

  const upperL = spineA + 180 + pose.shoulderL;
  const upperR = spineA + 180 + pose.shoulderR;
  const foreL = upperL + pose.elbowL;
  const foreR = upperR + pose.elbowR;
  const elbowL = along(shoulderL, upperL, BONES.upperArm);
  const elbowR = along(shoulderR, upperR, BONES.upperArm);
  const thighL = pose.rot + pose.hipL;
  const thighR = pose.rot + pose.hipR;
  const shinL = thighL + pose.kneeL;
  const shinR = thighR + pose.kneeR;
  const kneeL = along(hipL, thighL, BONES.thigh);
  const kneeR = along(hipR, thighR, BONES.thigh);
  const ankleL = along(kneeL, shinL, BONES.shin);
  const ankleR = along(kneeR, shinR, BONES.shin);
  return {
    p: {
      pelvis,
      chest,
      neck,
      head,
      shoulderL,
      elbowL,
      wristL: along(elbowL, foreL, BONES.forearm),
      shoulderR,
      elbowR,
      wristR: along(elbowR, foreR, BONES.forearm),
      hipL,
      kneeL,
      ankleL,
      toeL: along(ankleL, shinL + pose.ankleL, BONES.foot),
      hipR,
      kneeR,
      ankleR,
      toeR: along(ankleR, shinR + pose.ankleR, BONES.foot),
    },
    a: { spine: spineA, head: headA, upperL, upperR, foreL, foreR, thighL, thighR, shinL, shinR },
  };
}

/** Shortest signed difference b - a in degrees, in [-180, 180). */
export function angleDelta(a: number, b: number) {
  'worklet';
  return ((((b - a + 180) % 360) + 360) % 360) - 180;
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  'worklet';
  const out = { ...a, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  for (let i = 0; i < ANGLE_KEYS.length; i++) {
    const k = ANGLE_KEYS[i];
    out[k] = a[k] + angleDelta(a[k], b[k]) * t;
  }
  return out;
}

// How far each joint's flesh/shoe (outline included) reaches below the joint, for grounding.
const GROUND_PAD: Partial<Record<Joint, number>> = {
  pelvis: 8,
  chest: 9,
  head: BONES.headRadius + 2,
  elbowL: 5.5,
  elbowR: 5.5,
  wristL: 5,
  wristR: 5,
  kneeL: 6.5,
  kneeR: 6.5,
  ankleL: 5.8,
  ankleR: 5.8,
  toeL: 6,
  toeR: 6,
};

/** Moves the pose vertically so its lowest point rests `lift` units above the ground (y = 0). */
export function ground(pose: Pose, view: View, lift = 0): Pose {
  const { p } = solve(pose, view);
  let low = -Infinity;
  for (const j of JOINTS) low = Math.max(low, p[j].y + (GROUND_PAD[j] ?? 0));
  return { ...pose, y: pose.y - low - lift };
}
