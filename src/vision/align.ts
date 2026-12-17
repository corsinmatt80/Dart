import { polar } from './board';
import { RgbaImage } from './calibrate';
import { Mat3, apply, invert, multiply, solve } from './homography';

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

const PATCH = 10;
const SEARCH = 14;
const MIN_POINTS = 12;

/** Drahtkreuzungen am Triple- und Double-Ring: kontrastreich und gut verteilt. */
const CORNERS = Array.from({ length: 20 }, (_, i) => i * 18 + 9).flatMap((angle) =>
  [99, 107, 162, 170].map((radius) => polar(angle, radius))
);

/**
 * Misst, wie sich das Handy gegenüber `reference` bewegt hat. Ergebnis ist eine
 * affine Abbildung von Pixeln in `reference` auf Pixel in `image`; `guess` ist
 * die zuletzt bekannte. Verdeckte Stellen fallen als Ausreisser weg. Null, wenn
 * sich das Bild zu stark verändert hat.
 */
export function align(reference: RgbaImage, image: RgbaImage, H: Mat3, guess: Mat3 = IDENTITY): Mat3 | null {
  const matches: { from: { x: number; y: number }; to: { x: number; y: number } }[] = [];
  for (const corner of CORNERS) {
    const p = apply(H, corner.x, corner.y);
    const from = { x: Math.round(p.x), y: Math.round(p.y) };
    const near = apply(guess, from.x, from.y);
    const to = match(reference, image, from, { x: Math.round(near.x), y: Math.round(near.y) });
    if (to) matches.push({ from, to });
  }
  if (matches.length < MIN_POINTS) return null;

  const shifts = matches.map((m) => {
    const g = apply(guess, m.from.x, m.from.y);
    return { x: m.to.x - g.x, y: m.to.y - g.y };
  });
  const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];
  const mx = median(shifts.map((s) => s.x)), my = median(shifts.map((s) => s.y));
  let kept = matches.filter((_, i) => Math.hypot(shifts[i].x - mx, shifts[i].y - my) < 5);
  let fit: Mat3 | null = null;
  for (const limit of [2.5, 1.5, 1.2]) {
    fit = kept.length >= MIN_POINTS ? affine(kept) : null;
    if (!fit) return null;
    const current = fit;
    kept = matches.filter((m) => {
      const q = apply(current, m.from.x, m.from.y);
      return Math.hypot(q.x - m.to.x, q.y - m.to.y) < limit;
    });
  }
  return kept.length >= MIN_POINTS ? fit : null;
}

/** Bestes Gegenstück eines Bildausschnitts, auf Bruchteile eines Pixels genau. */
function match(a: RgbaImage, b: RgbaImage, from: { x: number; y: number }, near: { x: number; y: number }) {
  const inside = (im: RgbaImage, p: { x: number; y: number }, r: number) =>
    p.x >= r && p.y >= r && p.x < im.width - r && p.y < im.height - r;
  if (!inside(a, from, PATCH) || !inside(b, near, PATCH + SEARCH)) return null;
  const green = (im: RgbaImage, x: number, y: number) => im.data[(y * im.width + x) * 4 + 1];

  const n = (2 * PATCH + 1) ** 2;
  const patch = new Float32Array(n);
  let mean = 0;
  for (let y = -PATCH, i = 0; y <= PATCH; y++)
    for (let x = -PATCH; x <= PATCH; x++) mean += patch[i++] = green(a, from.x + x, from.y + y);
  mean /= n;
  let energy = 0;
  for (let i = 0; i < n; i++) energy += (patch[i] -= mean) ** 2;
  if (energy / n < 100) return null;

  const size = 2 * SEARCH + 1;
  const score = new Float32Array(size * size);
  let best = 0;
  for (let dy = 0; dy < size; dy++)
    for (let dx = 0; dx < size; dx++) {
      let sum = 0, squares = 0, cross = 0;
      for (let y = -PATCH, i = 0; y <= PATCH; y++)
        for (let x = -PATCH; x <= PATCH; x++, i++) {
          const v = green(b, near.x + dx - SEARCH + x, near.y + dy - SEARCH + y);
          sum += v;
          squares += v * v;
          cross += v * patch[i];
        }
      const s = cross / Math.sqrt(energy * Math.max(1, squares - (sum * sum) / n));
      score[dy * size + dx] = s;
      if (s > score[best]) best = dy * size + dx;
    }
  const bx = best % size, by = Math.floor(best / size);
  if (score[best] < 0.85 || bx === 0 || by === 0 || bx === size - 1 || by === size - 1) return null;
  const peak = (l: number, c: number, r: number) => (l - r) / (2 * (l - 2 * c + r) || 1);
  return {
    x: near.x + bx - SEARCH + peak(score[best - 1], score[best], score[best + 1]),
    y: near.y + by - SEARCH + peak(score[best - size], score[best], score[best + size]),
  };
}

function affine(matches: { from: { x: number; y: number }; to: { x: number; y: number } }[]): Mat3 | null {
  const A = [0, 1, 2].map(() => [0, 0, 0]);
  const bx = [0, 0, 0], by = [0, 0, 0];
  for (const { from, to } of matches) {
    // Verschiebung statt Position: rechnet genauer
    const row = [from.x / 1000, from.y / 1000, 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) A[i][j] += row[i] * row[j];
      bx[i] += row[i] * (to.x - from.x);
      by[i] += row[i] * (to.y - from.y);
    }
  }
  const u = solve(A, bx), v = solve(A, by);
  if (!u || !v) return null;
  return [1 + u[0] / 1000, u[1] / 1000, u[2], v[0] / 1000, 1 + v[1] / 1000, v[2], 0, 0, 1];
}

/** Zeichnet `image` so um, dass `motion` ausgeglichen ist. */
export function warp(image: RgbaImage, motion: Mat3): RgbaImage {
  const { width, height, data } = image;
  const corners = [apply(motion, 0, 0), apply(motion, width, height)];
  const small = Math.max(
    Math.hypot(corners[0].x, corners[0].y),
    Math.hypot(corners[1].x - width, corners[1].y - height)
  );
  if (small < 0.4) return image;
  const back = invert(motion);
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sx = Math.min(width - 1.001, Math.max(0, back[0] * x + back[1] * y + back[2]));
      const sy = Math.min(height - 1.001, Math.max(0, back[3] * x + back[4] * y + back[5]));
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
      const i = (y0 * width + x0) * 4, o = (y * width + x) * 4, w = width * 4;
      for (let c = 0; c < 3; c++)
        out[o + c] =
          (data[i + c] * (1 - fx) + data[i + 4 + c] * fx) * (1 - fy) +
          (data[i + w + c] * (1 - fx) + data[i + w + 4 + c] * fx) * fy;
      out[o + 3] = 255;
    }
  return { data: out, width, height };
}

/** Abbildung von `a` nach `b`, wenn beide gegenüber demselben Bild bekannt sind. */
export function between(a: Mat3, b: Mat3): Mat3 {
  return multiply(b, invert(a));
}
