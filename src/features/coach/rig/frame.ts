import { BONES, JOINTS, solve, STAND, type Pose, type View } from './skeleton';

export type ViewBox = [number, number, number, number];

/** Relaxed front pose for the head-and-shoulders avatar. */
export const BUST_POSE: Pose = { ...STAND, shoulderL: -24, shoulderR: 24, elbowL: 14, elbowR: -14 };

/** Square crop around the bust's head, with room above for mood extras (zzz, steam). */
export function bustViewBox(): ViewBox {
  const { head } = solve(BUST_POSE, 'front').p;
  return [head.x - 34, head.y - 35, 68, 68];
}

/** Box that holds every pose of a demo (hair, hands and the widest physique included). */
export function figureViewBox(poses: readonly Pose[], view: View): ViewBox {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pose of poses) {
    const { p } = solve(pose, view);
    for (const j of JOINTS) {
      const pad = j === 'head' ? BONES.headRadius + 19 : 10; // hair tufts and the ponytail reach ~18 past the skull
      x0 = Math.min(x0, p[j].x - pad);
      y0 = Math.min(y0, p[j].y - pad);
      x1 = Math.max(x1, p[j].x + pad);
      y1 = Math.max(y1, p[j].y + pad);
    }
  }
  if (view === 'front') {
    // Buff shoulders are wider than the default rig.
    x0 -= 10;
    x1 += 10;
  }
  return [x0, y0, x1 - x0, y1 - y0];
}
