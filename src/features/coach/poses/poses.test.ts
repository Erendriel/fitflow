import { JOINTS, solve } from '../rig/skeleton';
import { buildCoachShapes, PHYSIQUE_PARAMS } from '../rig/shapes';
import { DEMOS, demoFor, idleDemo } from '.';

// Real slugs from supabase/seed.sql.
const SLUGS = [
  'bodyweight-squat',
  'push-up',
  'walking-lunge',
  'plank',
  'jumping-jacks',
  'glute-bridge',
  'mountain-climbers',
  'burpee',
  'crunch',
  'dumbbell-shoulder-press',
  'dumbbell-bent-over-row',
  'high-knees',
];

describe('exercise demos', () => {
  it('covers the required exercises', () => {
    for (const slug of SLUGS) expect(demoFor(slug)).not.toBeNull();
    expect(demoFor('battle-ropes')).toBeNull();
  });

  it.each(Object.entries(DEMOS))('%s is well formed and anatomically plausible', (_, demo) => {
    expect(demo.keyframes.length).toBeGreaterThanOrEqual(2);
    expect(demo.durationsMs).toHaveLength(demo.keyframes.length);
    for (const ms of demo.durationsMs) expect(ms).toBeGreaterThan(0);
    expect(demo.key).toBeGreaterThanOrEqual(0);
    expect(demo.key).toBeLessThan(demo.keyframes.length);
    for (const pose of demo.keyframes) {
      // Knees only bend backwards; elbows never hyperextend.
      for (const knee of [pose.kneeL, pose.kneeR]) {
        expect(knee).toBeLessThanOrEqual(0);
        expect(knee).toBeGreaterThanOrEqual(-160);
      }
      for (const elbow of [pose.elbowL, pose.elbowR]) expect(Math.abs(elbow)).toBeLessThanOrEqual(160);
      if (demo.view === 'side') for (const elbow of [pose.elbowL, pose.elbowR]) expect(elbow).toBeGreaterThanOrEqual(0);
      const { p } = solve(pose, demo.view);
      for (const j of JOINTS) {
        expect(Number.isFinite(p[j].x)).toBe(true);
        expect(p[j].y).toBeLessThanOrEqual(0.001); // nothing below the floor
      }
    }
  });

  it('builds the same number of shapes for every keyframe (animated slots stay stable)', () => {
    for (const demo of Object.values(DEMOS)) {
      const counts = demo.keyframes.map(
        (pose) =>
          buildCoachShapes({ coach: 'sis', pose, mood: 'happy', view: demo.view, physique: PHYSIQUE_PARAMS.fit, skeleton: false, prop: demo.prop })
            .body.length,
      );
      expect(new Set(counts).size).toBe(1);
    }
  });

  it('flexes when buff and hyped', () => {
    expect(idleDemo('hyped', 'buff').keyframes[0].elbowL).toBeLessThan(-90);
    expect(idleDemo('chill', 'fit').durationsMs[0]).toBeGreaterThan(idleDemo('hyped', 'fit').durationsMs[0]);
  });
});
