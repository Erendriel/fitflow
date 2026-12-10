// Turns the coach illustrations in docs/coach/art/*.png into app assets and wires them into the app.
//
//   npm run coach-art
//
// For every `<coach>-<kind>-<name>[-N].png` (e.g. bro-mood-hyped.png, bro-mood-hyped-2.png, sis-grave.png):
//   1. trims the transparent margin, so every picture is framed the same way whatever the source padding;
//   2. fits it in a 512x512 transparent canvas: busts centred, full-body pictures standing on the bottom edge;
//   3. writes a compressed WebP to assets/coach/;
//   4. regenerates src/features/coach/art/generated.ts (alternative versions grouped under one key).
// Demos (`<coach>-demo-<exercise-slug>-<frame>.png`) keep one scale across their frames; the array is the frames in order.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(root, 'docs/coach/art');
const outDir = path.join(root, 'assets/coach');
const genFile = path.join(root, 'src/features/coach/art/generated.ts');
const SIZE = 512;
const PAD = 16;

const NAME = /^(bro|sis)-(mood-[a-z]+|physique-[a-z]+|outfit-[a-z-]+?|demo-[a-z-]+?|grave)(?:-(\d+))?\.png$/;
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const BOX = SIZE - PAD * 2;
const webp = (img, out) =>
  img.webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(path.join(outDir, out));

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// Pass 1: parse names and trim every picture, grouped by key (versions, or the frames of a demo).
const groups = new Map();
const skipped = [];
// A demo frame may be borrowed from another demo (the plank starts where the push-up starts), so it is scaled
// together with the rest of its own demo's frames.
const BORROWED_FRAMES = { 'plank-1': 'push-up-1' };
const files = readdirSync(srcDir);
const sources = new Map(files.map((f) => [f, f]));
for (const coach of ['bro', 'sis'])
  for (const [frame, from] of Object.entries(BORROWED_FRAMES)) {
    const demo = `${coach}-demo-${frame.replace(/-\d+$/, '')}-`;
    const own = `${coach}-demo-${frame}.png`;
    const lender = `${coach}-demo-${from}.png`;
    if (!sources.has(own) && sources.has(lender) && files.some((f) => f.startsWith(demo)))
      sources.set(own, lender);
  }

for (const file of [...sources.keys()].sort()) {
  const m = NAME.exec(file);
  if (!m) {
    skipped.push(file);
    continue;
  }
  const [, coach, kind, version] = m;
  const key = `${coach}-${kind}`;
  const { data, info } = await sharp(path.join(srcDir, sources.get(file)))
    .trim({ threshold: 1 })
    .toBuffer({ resolveWithObject: true });
  if (!groups.has(key)) groups.set(key, []);
  groups
    .get(key)
    .push({ out: `${key}${version ? `-${version}` : ''}.webp`, data, w: info.width, h: info.height });
}

// Bottom-centred in the canvas (optionally nudged sideways), so feet, or hands and feet, share one floor line.
const onFloor = async ({ data }, w, h, dx = 0) =>
  sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: CLEAR } })
    .composite([
      {
        input: await sharp(data).resize(w, h).toBuffer(),
        left: Math.min(SIZE - w, Math.max(0, Math.round((SIZE - w) / 2) + dx)),
        top: SIZE - PAD - h,
      },
    ])
    .png()
    .toBuffer();
const standOnFloor = async (p, w, h, dx) => webp(sharp(await onFloor(p, w, h, dx)), p.out);

// Holds (the pose barely changes) are drawn by hand frame by frame, so size and position drift a little between
// frames. Each later frame gets the scale and sideways shift whose silhouette best overlaps the first frame's
// (floor line fixed), searched on 128 px masks.
const HOLD_DEMOS = new Set(['plank']);
const M = 128;
const K = SIZE / M;
const silhouette = async (png) => {
  const d = await sharp(png).resize(M, M).ensureAlpha().raw().toBuffer();
  return Uint8Array.from({ length: M * M }, (_, i) => (d[i * 4 + 3] > 60 ? 1 : 0));
};
function bestFit(ref, mask) {
  const cx = M / 2;
  const floor = (SIZE - PAD) / K;
  let best = { iou: -1, scale: 1, dx: 0 };
  for (let scale = 0.9; scale <= 1.1001; scale += 0.01)
    for (let dx = -12; dx <= 12; dx++) {
      let inter = 0;
      let union = 0;
      for (let y = 0; y < M; y++)
        for (let x = 0; x < M; x++) {
          const sx = Math.round((x - dx - cx) / scale + cx);
          const sy = Math.round((y - floor) / scale + floor);
          const b = sx >= 0 && sx < M && sy >= 0 && sy < M ? mask[sy * M + sx] : 0;
          const a = ref[y * M + x];
          inter += a & b;
          union += a | b;
        }
      if (union && inter / union > best.iou) best = { iou: inter / union, scale, dx };
    }
  return best;
}

// Pass 2: frame and write.
for (const [key, pics] of groups) {
  const kind = key.split('-')[1];
  if (kind === 'mood') {
    for (const p of pics)
      await webp(
        sharp(p.data)
          .resize(BOX, BOX, { fit: 'contain', background: CLEAR })
          .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: CLEAR }),
        p.out,
      );
  } else if (kind === 'demo') {
    // Frames come from different canvases, so trim-and-fit each would change the character's size mid-move.
    // All frames get the same body width instead (it barely changes in a rep), as large as the tallest frame allows.
    const width = Math.min(BOX, ...pics.map((p) => (BOX * p.w) / p.h));
    const size = (p, scale = 1) => {
      const w = Math.min(SIZE, Math.round(width * scale));
      return [w, Math.round((p.h * w) / p.w)];
    };
    const ref = HOLD_DEMOS.has(key.slice('xxx-demo-'.length))
      ? await silhouette(await onFloor(pics[0], ...size(pics[0])))
      : null;
    for (const [i, p] of pics.entries()) {
      if (!ref || i === 0) {
        await standOnFloor(p, ...size(p));
        continue;
      }
      const fit = bestFit(ref, await silhouette(await onFloor(p, ...size(p))));
      await standOnFloor(p, ...size(p, fit.scale), Math.round(fit.dx * K));
      console.log(
        `${p.out}: aligned to frame 1 (scale ${fit.scale.toFixed(2)}, shift ${Math.round(fit.dx * K)} px, overlap ${fit.iou.toFixed(2)})`,
      );
    }
  } else {
    for (const p of pics) {
      const scale = Math.min(BOX / p.w, BOX / p.h);
      await standOnFloor(p, Math.round(p.w * scale), Math.round(p.h * scale));
    }
  }
}

const lines = [...groups].map(([key, pics]) => {
  const reqs = pics.map(({ out: f }) => `require('../../../../assets/coach/${f}')`);
  return `  '${key}': ${reqs.length === 1 ? reqs[0] : `[${reqs.join(', ')}]`},`;
});
writeFileSync(
  genFile,
  `// Generated by scripts/build-coach-art.mjs from docs/coach/art. Do not edit: run \`npm run coach-art\`.\n` +
    `export const GENERATED_ART: Readonly<Record<string, number | readonly number[]>> = {\n${lines.join('\n')}\n};\n`,
);

console.log(`${[...groups.values()].flat().length} pictures in ${groups.size} keys → assets/coach`);
if (skipped.length)
  console.warn(`Skipped (name doesn't match <coach>-<kind>-<name>[-N].png): ${skipped.join(', ')}`);
