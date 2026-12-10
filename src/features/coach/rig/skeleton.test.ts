import { angleDelta, BONES, ground, lerpPose, solve, STAND, type Pose } from './skeleton';

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('solve (forward kinematics)', () => {
  it('stacks a standing coach vertically above the pelvis', () => {
    const { p } = solve(STAND, 'side');
    close(p.chest.x, STAND.x);
    close(p.chest.y, STAND.y - BONES.spine);
    close(p.head.y, STAND.y - BONES.spine - BONES.neck - BONES.head);
    close(p.wristL.y, p.chest.y + BONES.upperArm + BONES.forearm);
    close(p.ankleL.y, STAND.y + BONES.thigh + BONES.shin);
    close(p.toeL.x, p.ankleL.x + BONES.foot); // flat foot points forward
  });

  it('spreads shoulders and hips only in front view', () => {
    const side = solve(STAND, 'side').p;
    const front = solve(STAND, 'front').p;
    close(side.shoulderL.x, side.shoulderR.x);
    close(front.shoulderR.x - front.shoulderL.x, 2 * BONES.shoulder);
    close(front.hipR.x - front.hipL.x, 2 * BONES.hip);
  });

  it.each([
    ['raises the arm forward at +90°', { shoulderL: 90 }, 'wristL', BONES.upperArm + BONES.forearm, 0],
    ['bends the elbow forward', { elbowL: 90 }, 'wristL', BONES.forearm, BONES.upperArm],
    ['lifts the thigh forward at +90°', { hipL: 90, kneeL: -90 }, 'ankleL', BONES.thigh, BONES.shin],
  ] as const)('%s', (_, joints, joint, dx, dy) => {
    const s = solve({ ...STAND, ...joints }, 'side').p;
    const origin = joint === 'wristL' ? s.shoulderL : s.hipL;
    close(s[joint].x - origin.x, dx);
    close(s[joint].y - origin.y, dy);
  });

  it('rotates the whole body with the root', () => {
    const { p } = solve({ ...STAND, x: 0, y: 0, rot: -90 }, 'side');
    close(p.chest.x, BONES.spine); // lying prone, head towards +x
    close(p.chest.y, 0);
    close(p.ankleL.x, -(BONES.thigh + BONES.shin));
  });
});

describe('ground', () => {
  it('puts the lowest point on y = 0, or `lift` above it', () => {
    const shoe = 6; // GROUND_PAD.toe: the flat sneaker's toe is the lowest point
    close(solve(ground(STAND, 'side'), 'side').p.ankleL.y + shoe, 0);
    close(solve(ground(STAND, 'side', 5), 'side').p.ankleL.y + shoe, -5);
  });
});

describe('angleDelta / lerpPose', () => {
  it.each([
    [10, 30, 20],
    [350, 10, 20],
    [10, 350, -20],
    [-170, 170, -20],
    [0, 180, -180],
  ])('delta %p → %p is %p', (a, b, d) => close(angleDelta(a, b), d));

  it('interpolates angles the short way and positions linearly', () => {
    const a: Pose = { ...STAND, x: 0, shoulderL: 170 };
    const b: Pose = { ...STAND, x: 10, shoulderL: -170 };
    const mid = lerpPose(a, b, 0.5);
    close(mid.x, 5);
    close(mid.shoulderL, 180);
    expect(lerpPose(a, b, 0)).toEqual(a);
    close(lerpPose(a, b, 1).shoulderL, 190); // same direction as -170
  });
});
