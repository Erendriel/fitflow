/**
 * Data-driven exercise demos: 2-5 keyframe poses per exercise slug (supabase/seed.sql), looped with eased
 * interpolation. Angle conventions are documented in rig/skeleton.ts; side views face right (+x).
 */
import type { Mood } from '@/features/retention';

import { ground, solve, STAND, type Joint, type Pose, type View } from '../rig/skeleton';
import type { Physique } from '../services/physique';

export type ExerciseDemo = {
  keyframes: Pose[];
  /** durationsMs[i] = time from keyframe i to keyframe i + 1 (the last one wraps to the first). */
  durationsMs: number[];
  view: 'side' | 'front';
  /** Most instructive keyframe: shown alone when motion is reduced. */
  key: number;
  /** Equipment held in both hands. */
  prop?: 'dumbbell';
};

const FRONT: Pose = { ...STAND, shoulderL: -6, shoulderR: 6, ankleL: -75, ankleR: 75 };
/** Relaxed standing pose facing the viewer, feet on the ground. */
export const FRONT_STAND = ground(FRONT, 'front');

const kf = (view: View, joints: Partial<Pose>, lift = 0) => ground({ ...(view === 'front' ? FRONT : STAND), ...joints }, view, lift);

/** Shifts `pose` horizontally so `joint` stays where it is in `ref` (hands or feet planted on the floor). */
const pin = (pose: Pose, ref: Pose, joint: Joint, view: View): Pose => ({
  ...pose,
  x: pose.x + solve(ref, view).p[joint].x - solve(pose, view).p[joint].x,
});

// ---- building blocks ---------------------------------------------------------
const highPlank = kf('side', { rot: -62, shoulderL: 62, shoulderR: 62, neck: 32 });
const deepSquatHands = pin(
  kf('side', { spine: -70, neck: 40, hipL: 100, kneeL: -135, ankleL: 125, hipR: 100, kneeR: -135, ankleR: 125, shoulderL: 118, shoulderR: 112 }),
  highPlank,
  'wristL',
  'side',
);
const squatBottom = kf('side', { spine: -40, neck: 25, head: 8, hipL: 82, kneeL: -102, ankleL: 110, hipR: 82, kneeR: -102, ankleR: 110, shoulderL: 128, shoulderR: 124 });
const lunge = (front: 'L' | 'R') => {
  const [f, b] = front === 'L' ? (['L', 'R'] as const) : (['R', 'L'] as const);
  return kf('side', {
    [`hip${f}`]: 80,
    [`knee${f}`]: -80,
    [`ankle${f}`]: 90,
    [`hip${b}`]: -25,
    [`knee${b}`]: -75,
    [`ankle${b}`]: 100,
    [`shoulder${f}`]: -25,
    [`elbow${f}`]: 40,
    [`shoulder${b}`]: 30,
    [`elbow${b}`]: 40,
  });
};
const highKnee = (up: 'L' | 'R') => {
  const [u, d] = up === 'L' ? (['L', 'R'] as const) : (['R', 'L'] as const);
  return kf(
    'side',
    {
      [`hip${u}`]: 92,
      [`knee${u}`]: -95,
      [`ankle${u}`]: 125,
      [`shoulder${u}`]: -35,
      [`elbow${u}`]: 85,
      [`shoulder${d}`]: 45,
      [`elbow${d}`]: 85,
    },
    2,
  );
};
const climber = (drive: 'L' | 'R') =>
  pin({ ...highPlank, [`hip${drive}`]: 100, [`knee${drive}`]: -135, [`ankle${drive}`]: 90 }, highPlank, 'wristL', 'side');
const lyingBent = { rot: 90, neck: -30, hipL: 70, kneeL: -140, ankleL: 70, hipR: 70, kneeR: -140, ankleR: 70 };

export const DEMOS: Record<string, ExerciseDemo> = {
  'bodyweight-squat': {
    keyframes: [kf('side', { shoulderL: 10, shoulderR: 10 }), pin(squatBottom, STAND, 'ankleL', 'side')],
    durationsMs: [1000, 1000],
    view: 'side',
    key: 1,
  },
  'push-up': {
    keyframes: [highPlank, pin(kf('side', { rot: -82, neck: 38, shoulderL: -40, elbowL: 135, shoulderR: -40, elbowR: 135 }), highPlank, 'wristL', 'side')],
    durationsMs: [900, 900],
    view: 'side',
    key: 1,
  },
  'walking-lunge': {
    keyframes: [kf('side', {}), lunge('L'), kf('side', {}), lunge('R')],
    durationsMs: [700, 700, 700, 700],
    view: 'side',
    key: 1,
  },
  plank: {
    keyframes: [
      kf('side', { rot: -76, neck: 36, shoulderL: 76, elbowL: 90, shoulderR: 76, elbowR: 90, ankleL: 90, ankleR: 90 }),
      kf('side', { rot: -75, neck: 39, shoulderL: 75, elbowL: 90, shoulderR: 75, elbowR: 90, ankleL: 90, ankleR: 90 }),
    ],
    durationsMs: [1400, 1400],
    view: 'side',
    key: 0,
  },
  'jumping-jacks': {
    keyframes: [
      kf('front', { elbowL: -10, elbowR: 10 }),
      kf('front', { shoulderL: -135, elbowL: -10, shoulderR: 135, elbowR: 10, hipL: -24, hipR: 24, ankleL: -50, ankleR: 50 }, 3),
    ],
    durationsMs: [380, 380],
    view: 'front',
    key: 1,
  },
  'glute-bridge': {
    keyframes: [kf('side', { ...lyingBent }), kf('side', { rot: 122, neck: -55, shoulderL: -32, shoulderR: -32, hipL: 0, kneeL: -115, ankleL: 85, hipR: 0, kneeR: -115, ankleR: 85 })],
    durationsMs: [900, 1100],
    view: 'side',
    key: 1,
  },
  'mountain-climbers': {
    keyframes: [climber('L'), highPlank, climber('R'), highPlank],
    durationsMs: [260, 260, 260, 260],
    view: 'side',
    key: 0,
  },
  burpee: {
    keyframes: [kf('side', {}), deepSquatHands, highPlank, deepSquatHands, kf('side', { shoulderL: 118, elbowL: 5, shoulderR: 108, elbowR: 5, ankleL: 130, ankleR: 130 }, 7)],
    durationsMs: [450, 450, 450, 500, 500],
    view: 'side',
    key: 2,
  },
  crunch: {
    keyframes: [kf('side', { ...lyingBent, shoulderL: 0, shoulderR: 0 }), kf('side', { ...lyingBent, spine: -32, neck: -15, shoulderL: 45, shoulderR: 45 })],
    durationsMs: [800, 800],
    view: 'side',
    key: 1,
  },
  'dumbbell-shoulder-press': {
    keyframes: [
      kf('front', { shoulderL: -75, elbowL: -105, shoulderR: 75, elbowR: 105 }),
      kf('front', { shoulderL: -132, elbowL: -35, shoulderR: 132, elbowR: 35 }),
    ],
    durationsMs: [900, 900],
    view: 'front',
    key: 1,
    prop: 'dumbbell',
  },
  'dumbbell-bent-over-row': {
    keyframes: [
      kf('side', { spine: -58, neck: 30, hipL: 22, kneeL: -28, ankleL: 96, hipR: 22, kneeR: -28, ankleR: 96, shoulderL: 58, shoulderR: 58 }),
      kf('side', { spine: -58, neck: 30, hipL: 22, kneeL: -28, ankleL: 96, hipR: 22, kneeR: -28, ankleR: 96, shoulderL: -10, elbowL: 70, shoulderR: -10, elbowR: 70 }),
    ],
    durationsMs: [900, 900],
    view: 'side',
    key: 1,
    prop: 'dumbbell',
  },
  'high-knees': {
    keyframes: [highKnee('L'), highKnee('R')],
    durationsMs: [320, 320],
    view: 'side',
    key: 0,
  },
};

export function demoFor(slug: string): ExerciseDemo | null {
  return DEMOS[slug] ?? null;
}

const breathe = (a: Partial<Pose>, b: Partial<Pose>, ms: number): ExerciseDemo => ({
  keyframes: [kf('front', a), kf('front', b)],
  durationsMs: [ms, ms],
  view: 'front',
  key: 0,
});

/** Full-body companion idle loop: flexing when buff and hyped, otherwise a mood-flavoured breathe. */
export function idleDemo(mood: Mood, physique: Physique): ExerciseDemo {
  if (physique === 'buff' && (mood === 'hyped' || mood === 'proud')) {
    return breathe(
      { shoulderL: -95, elbowL: -105, shoulderR: 95, elbowR: 105 },
      { shoulderL: -40, elbowL: -110, shoulderR: 40, elbowR: 110, spine: 0 },
      700,
    );
  }
  switch (mood) {
    case 'hyped':
      return breathe({ shoulderL: -150, elbowL: -20, shoulderR: 10 }, { shoulderL: -10, shoulderR: 150, elbowR: 20 }, 450);
    case 'angry':
    case 'grumpy':
      return breathe({ shoulderL: -40, elbowL: 70, shoulderR: 40, elbowR: -70, head: -3 }, { shoulderL: -40, elbowL: 70, shoulderR: 40, elbowR: -70, head: 3 }, mood === 'angry' ? 250 : 900);
    default:
      return breathe({ shoulderL: -6, shoulderR: 6 }, { shoulderL: -9, shoulderR: 9, neck: 2 }, mood === 'chill' || mood === 'bored' ? 1600 : 1100);
  }
}
