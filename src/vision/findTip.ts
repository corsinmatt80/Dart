import { RgbaImage } from './calibrate';
import { Mat3, Point, apply, invert } from './homography';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TipResult {
  /** Einstichpunkt in Bildpixeln */
  tip: Point;
  /** Richtung der Dartachse im Bild, vom Flight zur Spitze (Einheitsvektor) */
  direction: Point;
  /** Länge des gefundenen Darts in mm, gemessen auf der Board-Ebene */
  lengthMm: number;
  lengthPx: number;
  /** Wie deutlich er sich abhebt: aufsummierte Veränderung in mm */
  strength: number;
}

interface Line {
  origin: Point;
  u: Point;
}

interface Run {
  from: number;
  to: number;
  sum: number;
}

/** Zugabe um den veränderten Bereich; die dünne Spitze fehlt dort oft. */
const MARGIN_MM = 25;
/** So weit darf ein Dart im Bild von der Senkrechten zum Board abweichen. */
const MAX_LEAN_DEG = 35;
/** Grössere Lücken gehören nicht mehr zum selben Dart. */
const MAX_GAP_MM = 9;
const MIN_LENGTH_MM = 20;
/** Radius der Scheibe samt etwas Spiel */
const ZONE_MM = 232;
/** So weit ragt ein Dart im Bild höchstens heraus */
const DART_REACH_MM = 130;
/** Schwächeres ist nur eine Lichtänderung; scharf abgebildete Darts liegen über 1300. */
const MIN_STRENGTH = 200;
/** Ab dieser mittleren Veränderung (0–255) ist an einer Stelle etwas Neues. */
const THRESHOLD = 5;
/** Stärker dunkelt ein Schatten das Board nicht ab. */
const DARKEST_SHADOW = 0.5;
/** So weit dürfen die Farben im Schatten auseinanderlaufen (Umgebungslicht). */
const TINT = 1.06;

/**
 * Bildrichtung, in die ein senkrecht steckender Dart zum Board hin zeigt.
 * Die Brennweite ist nur geschätzt, für eine Suchrichtung genügt das.
 */
export function dartDirection(H: Mat3, at: Point, width: number, height: number): Point {
  const f = 1.3 * Math.max(width, height);
  const cx = width / 2, cy = height / 2;
  const column = (i: number) => [(H[i] - cx * H[i + 6]) / f, (H[i + 3] - cy * H[i + 6]) / f, H[i + 6]];
  const a = column(0), b = column(1);
  const size = Math.sqrt(Math.hypot(...a) * Math.hypot(...b));
  // x rechts, y unten: das Kreuzprodukt zeigt von der Kamera weg ins Board hinein
  const n = [
    (a[1] * b[2] - a[2] * b[1]) / size,
    (a[2] * b[0] - a[0] * b[2]) / size,
    (a[0] * b[1] - a[1] * b[0]) / size,
  ];
  const x = f * n[0] + (cx - at.x) * n[2];
  const y = f * n[1] + (cy - at.y) * n[2];
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

/**
 * Prüft, ob an einer Bildstelle ein Dart zu sehen sein kann, der im Board steckt:
 * auf der Scheibe selbst oder dort, wohin Schaft und Flight darüber hinausragen.
 */
export function dartZone(H: Mat3, width: number, height: number): (x: number, y: number) => boolean {
  const G = invert(H);
  const center = apply(H, 0, 0);
  const direction = dartDirection(H, center, width, height);
  const right = apply(H, 100, 0), down = apply(H, 0, 100);
  const reach =
    (Math.max(Math.hypot(right.x - center.x, right.y - center.y), Math.hypot(down.x - center.x, down.y - center.y)) /
      100) *
    DART_REACH_MM;
  const inside = (x: number, y: number) => {
    const p = apply(G, x, y);
    return p.x * p.x + p.y * p.y < ZONE_MM * ZONE_MM;
  };
  return (x, y) => {
    for (let t = 0; t <= 1; t += 0.25)
      if (inside(x + direction.x * reach * t, y + direction.y * reach * t)) return true;
    return false;
  };
}

/**
 * Wie stark sich jedes Pixel verändert hat. Verglichen wird mit der Spanne der
 * Nachbarpixel, damit Drähte bei kleinsten Verschiebungen nicht aufleuchten.
 */
export function difference(before: RgbaImage, after: RgbaImage, box: Box, step = 1) {
  const { width: W, height: H } = before;
  const gain = [0, 1, 2].map((c) => {
    const ratios: number[] = [];
    for (let y = box.y; y < box.y + box.height; y += 5)
      for (let x = box.x; x < box.x + box.width; x += 5) {
        const i = (y * W + x) * 4 + c;
        if (before.data[i] > 50 && before.data[i] < 245) ratios.push(after.data[i] / before.data[i]);
      }
    ratios.sort((a, b) => a - b);
    return ratios.length > 50 ? Math.min(1.2, Math.max(0.8, ratios[ratios.length >> 1])) : 1;
  });
  /** jede Veränderung */
  const raw = new Float32Array(box.width * box.height);
  /** nur was kein Schatten sein kann */
  const solid = new Float32Array(box.width * box.height);
  const value = [0, 0, 0], low = [0, 0, 0], high = [0, 0, 0];
  for (let y = 0; y < box.height; y += step)
    for (let x = 0; x < box.width; x += step) {
      const X = x + box.x, Y = y + box.y;
      let changed = false;
      for (let c = 0; c < 3; c++) {
        value[c] = after.data[(Y * W + X) * 4 + c];
        low[c] = 255;
        high[c] = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = Math.min(W - 1, Math.max(0, X + dx)), yy = Math.min(H - 1, Math.max(0, Y + dy));
            const b = before.data[(yy * W + xx) * 4 + c] * gain[c];
            low[c] = Math.min(low[c], b);
            high[c] = Math.max(high[c], b);
          }
        changed ||= value[c] < low[c] - 4 || value[c] > high[c] + 4;
      }
      if (!changed) continue;
      // Schatten dunkelt alle Farben gleich stark ab; was sich so erklären lässt, zählt nicht
      let most = Infinity;
      for (let k = 1; k >= DARKEST_SHADOW - 1e-6; k -= 0.05) {
        let worst = 0;
        for (let c = 0; c < 3; c++)
          worst = Math.max(worst, value[c] - high[c] * Math.min(1, k * TINT), (low[c] * k) / TINT - value[c]);
        most = Math.min(most, worst);
      }
      raw[y * box.width + x] = Math.max(...[0, 1, 2].map((c) => Math.max(value[c] - high[c], low[c] - value[c])));
      solid[y * box.width + x] = most;
    }
  return { raw, solid };
}

/**
 * Sucht im Vorher/Nachher-Vergleich den neuen Dart und seinen Einstichpunkt.
 * Mit einem Bild des leeren Boards zählt nur, was auch dort fehlt: so wird ein
 * herausgezogener Dart nicht für einen neuen gehalten.
 */
export function findTip(
  before: RgbaImage,
  after: RgbaImage,
  H: Mat3,
  change: Box,
  empty?: RgbaImage
): TipResult | null {
  const { width, height } = after;
  if (before.width !== width || before.height !== height) return null;
  const center = { x: change.x + change.width / 2, y: change.y + change.height / 2 };
  const G = invert(H);
  const c = apply(G, center.x, center.y);
  // Massstab quer zur Verkürzung: so dick erscheint ein Dart im Bild
  const ex = apply(H, c.x + 1, c.y), ey = apply(H, c.x, c.y + 1);
  const J = [ex.x - center.x, ey.x - center.x, ex.y - center.y, ey.y - center.y];
  const sum2 = J.reduce((sum, v) => sum + v * v, 0);
  const det = J[0] * J[3] - J[1] * J[2];
  const px = Math.sqrt((sum2 + Math.sqrt(Math.max(0, sum2 * sum2 - 4 * det * det))) / 2);

  const margin = MARGIN_MM * px;
  const x0 = Math.max(0, Math.floor(change.x - margin)), y0 = Math.max(0, Math.floor(change.y - margin));
  const box = {
    x: x0,
    y: y0,
    width: Math.min(width, Math.ceil(change.x + change.width + margin)) - x0,
    height: Math.min(height, Math.ceil(change.y + change.height + margin)) - y0,
  };
  if (box.width < 10 || box.height < 10) return null;
  const { raw, solid } = difference(before, after, box);
  if (empty && empty !== before) {
    const other = difference(empty, after, box);
    for (let i = 0; i < solid.length; i++) {
      solid[i] = Math.min(solid[i], other.solid[i]);
      raw[i] = Math.min(raw[i], other.raw[i]);
    }
  }

  const inZone = dartZone(H, width, height);
  for (let y = 0; y < box.height; y++)
    for (let x = 0; x < box.width; x++) {
      const i = y * box.width + x;
      if (raw[i] && !inZone(x + box.x, y + box.y)) raw[i] = solid[i] = 0;
    }

  // 1. Achse: die Gerade mit der meisten Veränderung, ungefähr senkrecht zum Board
  const strong: number[] = [];
  for (let y = 0; y < box.height; y++)
    for (let x = 0; x < box.width; x++)
      if (solid[y * box.width + x] > 12) strong.push(x - box.width / 2, y - box.height / 2, Math.min(60, solid[y * box.width + x]));
  const expected = dartDirection(H, center, width, height);
  const base = Math.atan2(expected.y, expected.x);
  const half = Math.ceil(Math.hypot(box.width, box.height) / 2) + 2;
  const vote = (angle: number, step: number) => {
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const bins = new Float32Array(2 * half + 1);
    for (let i = 0; i < strong.length; i += 3 * step)
      bins[Math.round(strong[i + 1] * cos - strong[i] * sin) + half] += strong[i + 2] * step;
    // Schmaler Streifen zählt, Veränderung direkt daneben (Flights, Schatten) zählt dagegen
    const total = new Float64Array(bins.length + 1);
    bins.forEach((v, i) => (total[i + 1] = total[i] + v));
    const inner = Math.max(1, Math.round(2.5 * px)), from = Math.round(5 * px), to = Math.round(10 * px);
    const sum = (a: number, b: number) =>
      total[Math.min(bins.length, Math.max(0, b + 1))] - total[Math.min(bins.length, Math.max(0, a))];
    let top = { score: 0, angle, offset: 0 };
    for (let b = 0; b < bins.length; b++) {
      const middle = sum(b - inner, b + inner) + sum(b - 1, b + 1);
      const beside = sum(b - to, b - from) + sum(b + from, b + to);
      const score = middle - (beside * inner) / (to - from);
      if (score > top.score) top = { score, angle, offset: b - half };
    }
    return top;
  };
  const rad = Math.PI / 180;
  let best = { score: 0, angle: base, offset: 0 };
  for (let a = -MAX_LEAN_DEG; a <= MAX_LEAN_DEG; a++) {
    const v = vote(base + a * rad, 3);
    if (v.score > best.score) best = v;
  }
  const coarse = best.angle;
  best = { ...best, score: 0 };
  for (let a = -1; a <= 1; a += 0.2) {
    const v = vote(coarse + a * rad, 1);
    if (v.score > best.score) best = v;
  }

  // 2. Entlang der Achse: wo etwas Schmales neu ist, steckt der Dart
  let line: Line = {
    u: { x: Math.cos(best.angle), y: Math.sin(best.angle) },
    origin: {
      x: box.width / 2 - best.offset * Math.sin(best.angle),
      y: box.height / 2 + best.offset * Math.cos(best.angle),
    },
  };
  const at = (map: Float32Array, t: number, s: number) => {
    const x = Math.round(line.origin.x + t * line.u.x - s * line.u.y);
    const y = Math.round(line.origin.y + t * line.u.y + s * line.u.x);
    return x < 0 || y < 0 || x >= box.width || y >= box.height ? 0 : map[y * box.width + x];
  };
  /** Mittlere Veränderung quer zur Achse zwischen zwei Abständen (mm) */
  const across = (map: Float32Array, t: number, fromMm: number, toMm: number) => {
    const a = Math.round(fromMm * px), b = Math.max(a, Math.round(toMm * px));
    let sum = 0;
    for (let s = a; s <= b; s++) sum += Math.min(60, at(map, t, s));
    return sum / (b - a + 1);
  };
  const reach = Math.ceil(Math.hypot(box.width, box.height));
  const findEnd = (): (Run & { front: number }) | null => {
    const runs: Run[] = [];
    for (let t = -reach; t <= reach; t++) {
      const v = (across(solid, t - 1, -0.8, 0.8) + across(solid, t, -0.8, 0.8) + across(solid, t + 1, -0.8, 0.8)) / 3;
      if (v < THRESHOLD) continue;
      const narrow = Math.max(0, v - Math.max(across(solid, t, -10, -6), across(solid, t, 6, 10)));
      const run = runs[runs.length - 1];
      if (run && t - run.to <= MAX_GAP_MM * px) {
        run.to = t;
        run.sum += narrow;
      } else runs.push({ from: t, to: t, sum: narrow });
    }
    // Dunkler Schaft auf schwarzem Feld oder ein Flight davor reisst Lücken:
    // alle kräftigen Stücke zusammen sind der Dart
    const strongest = Math.max(0, ...runs.map((r) => r.sum));
    const parts = runs.filter((r) => r.sum > strongest * 0.2);
    if (!parts.length) return null;
    return {
      from: parts[0].from,
      front: parts[parts.length - 1].from,
      to: parts[parts.length - 1].to,
      sum: parts.reduce((sum, r) => sum + r.sum, 0),
    };
  };

  // 3. Achse am vorderen Teil ausrichten: Flights verziehen sie sonst
  let run = findEnd();
  for (const sideMm of [7, 5, 4]) {
    if (!run) return null;
    const points: [number, number][] = [];
    for (let t = Math.max(run.front, run.to - 50 * px); t <= run.to; t++) {
      let low = Infinity, high = -Infinity;
      for (let s = Math.round(-sideMm * px); s <= sideMm * px; s++)
        if (at(solid, t, s) > 6) {
          low = Math.min(low, s);
          high = Math.max(high, s);
        }
      if (high - low >= 2 * px) points.push([t, (low + high) / 2]);
    }
    const fit = robustLine(points);
    if (fit && Math.abs(fit.slope) < 0.35) {
      const { u, origin } = line;
      const length = Math.hypot(1, fit.slope);
      line = {
        origin: { x: origin.x - fit.offset * u.y, y: origin.y + fit.offset * u.x },
        u: { x: (u.x - fit.slope * u.y) / length, y: (u.y + fit.slope * u.x) / length },
      };
    }
    run = findEnd();
  }
  if (!run) return null;

  // 4. Die Metallspitze kann farblich wie Schatten aussehen, ist aber schmal
  let end = run.to;
  for (let t = end + 1; t - end <= px && t - run.to <= 12 * px; t++) {
    const middle = across(raw, t, -0.6, 0.6);
    if (middle - Math.max(across(raw, t, -3, -2), across(raw, t, 2, 3)) > THRESHOLD) end = t;
  }

  const lengthMm = (end - run.from) / px;
  const strength = run.sum / px;
  if (lengthMm < MIN_LENGTH_MM || strength < MIN_STRENGTH) return null;
  return {
    tip: { x: box.x + line.origin.x + end * line.u.x, y: box.y + line.origin.y + end * line.u.y },
    direction: line.u,
    lengthMm,
    lengthPx: end - run.from,
    strength,
  };
}

/** Gerade s = offset + slope * t; Ausreisser fliegen schrittweise raus. */
function robustLine(points: [number, number][]): { offset: number; slope: number } | null {
  let kept = points;
  let line = { offset: 0, slope: 0 };
  for (let round = 0; round < 5; round++) {
    if (kept.length < 15) return null;
    const n = kept.length;
    const mt = kept.reduce((sum, p) => sum + p[0], 0) / n;
    const ms = kept.reduce((sum, p) => sum + p[1], 0) / n;
    const tt = kept.reduce((sum, p) => sum + (p[0] - mt) ** 2, 0);
    const slope = kept.reduce((sum, p) => sum + (p[0] - mt) * (p[1] - ms), 0) / tt;
    line = { offset: ms - slope * mt, slope };
    const error = ([t, s]: [number, number]) => Math.abs(s - line.offset - line.slope * t);
    const errors = kept.map(error).sort((a, b) => a - b);
    const limit = Math.max(1.5, 2 * errors[n >> 1]);
    kept = points.filter((p) => error(p) <= limit);
  }
  return line;
}
