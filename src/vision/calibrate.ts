import { DARTBOARD_ORDER } from '../games/types';
import { RADII, polar, toPolar } from './board';
import { Mat3, Point, apply, invert, multiply, normalize, rotation, solve } from './homography';

/**
 * Findet die Dartscheibe in einem Bild, ohne OpenCV.
 *
 * 1. Rote und grüne Pixel (Double-, Triple-Ring, Bull) liefern über ihre
 *    Streuung eine erste Ellipse – mehrere Kandidaten, falls Störendes im Bild ist.
 * 2. Die Ringkanten verfeinern daraus die volle Perspektive.
 * 3. Rot/Grün wechselt pro Feld. Das legt die Drehung bis auf 36° fest, die 20
 *    ist dann die Möglichkeit, die am ehesten nach oben zeigt. Spricht der
 *    Zahlenring klar dagegen, liegt die Kamera quer.
 * 4. Ringe und Feldgrenzen zusammen ergeben die endgültige Lage.
 * 5. Zur Kontrolle wird das erwartete Farbmuster mit dem Bild verglichen.
 */

export interface RgbaImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface Calibration {
  /** Board (mm, 20 oben) -> Bildpixel */
  H: Mat3;
  /** Anteil der Kontrollpunkte mit der erwarteten Farbe, 0–1 */
  confidence: number;
}

/** Ab hier gilt eine Kalibrierung als verlässlich. */
export const MIN_CONFIDENCE = 0.85;

const RED = 1;
const GREEN = 2;

interface Features {
  width: number;
  height: number;
  /** 0, RED oder GREEN pro Pixel */
  color: Uint8Array;
  /** Helligkeit pro Pixel */
  luma: Uint8Array;
}

function extractFeatures({ data, width, height }: RgbaImage): Features {
  const raw = new Uint8Array(width * height);
  const luma = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < raw.length; i++, p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    luma[i] = (r * 77 + g * 150 + b * 29) >> 8;
    const max = Math.max(r, g, b);
    const delta = max - Math.min(r, g, b);
    if (max < 30 || delta < 14) continue;
    const sat = delta / max;
    if (max === r) {
      const hue = (60 * (g - b)) / delta;
      if (hue > -22 && hue < 19 && sat > 0.45) raw[i] = RED;
    } else if (max === g) {
      const hue = 120 + (60 * (b - r)) / delta;
      if (hue > 78 && hue < 180 && sat > 0.28) raw[i] = GREEN;
    }
  }

  // Einzelne Ausreisser entfernen: mindestens 4 der 8 Nachbarn gleich
  const color = new Uint8Array(raw.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const c = raw[i];
      if (!c) continue;
      let same = 0;
      for (const o of [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1])
        if (raw[i + o] === c) same++;
      if (same >= 4) color[i] = c;
    }
  }
  return { width, height, color, luma };
}

// --- 1. Kandidaten -------------------------------------------------------

/** Affine Startlage aus Schwerpunkt und Streuung; `k` = Double-Radius in Sigma. */
function affineFromMoments(points: Point[], k: number): Mat3 | null {
  const n = points.length;
  if (n < 60) return null;
  let mx = 0, my = 0;
  for (const p of points) { mx += p.x; my += p.y; }
  mx /= n; my /= n;
  let a = 0, b = 0, c = 0;
  for (const p of points) {
    a += (p.x - mx) ** 2;
    b += (p.x - mx) * (p.y - my);
    c += (p.y - my) ** 2;
  }
  a /= n; b /= n; c /= n;
  const det = a * c - b * b;
  if (det < 1) return null;
  // Symmetrische Wurzel der Kovarianz: enthält keine Drehung, "oben" bleibt oben
  const s = Math.sqrt(det);
  const t = Math.sqrt(a + c + 2 * s);
  const f = k / t / RADII.doubleOuter;
  return [(a + s) * f, b * f, mx, b * f, (c + s) * f, my, 0, 0, 1];
}

function colorPoints(f: Features): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < f.color.length; i++)
    if (f.color[i]) points.push({ x: i % f.width, y: Math.floor(i / f.width) });
  return points;
}

// Sigma der roten/grünen Fläche einer ganzen Scheibe ist ca. 103 mm
const BOARD_SIGMAS = RADII.doubleOuter / 102.6;

function candidates(f: Features): Mat3[] {
  const out: Mat3[] = [];
  const points = colorPoints(f);
  const step = Math.max(1, Math.floor(points.length / 20000));
  const sparse = points.filter((_, i) => i % step === 0);

  // Zusammenhängende Flächen: der Double-Ring ist meist eine davon
  for (const component of largestComponents(f, 8)) {
    const ring = affineFromMoments(component, Math.SQRT2);
    if (ring) out.push(ring);
  }

  // Alle Farbpunkte, schrittweise auf das Zusammenpassende eingegrenzt. Start
  // mit dem ganzen Bild und mit Ausschnitten um die Mitte.
  for (const part of [1, 0.75, 0.5]) {
    let current = sparse.filter(
      (p) =>
        Math.abs(p.x - f.width / 2) <= (part * f.width) / 2 &&
        Math.abs(p.y - f.height / 2) <= (part * f.height) / 2
    );
    for (let i = 0; i < 12; i++) {
      const m = affineFromMoments(current, BOARD_SIGMAS);
      if (!m) break;
      if (i >= 5) out.push(m);
      const G = invert(m);
      const next = sparse.filter((p) => {
        const q = apply(G, p.x, p.y);
        return Math.hypot(q.x, q.y) < RADII.doubleOuter * 1.22;
      });
      if (next.length === current.length) break;
      current = next;
    }
  }
  return out;
}

/** Grösste zusammenhängende Farbflächen; schmale Lücken (Drähte) werden überbrückt. */
function largestComponents(f: Features, count: number): Point[][] {
  const cell = 3;
  const w = Math.ceil(f.width / cell);
  const h = Math.ceil(f.height / cell);
  const grid = new Uint8Array(w * h);
  for (let i = 0; i < f.color.length; i++) {
    if (!f.color[i]) continue;
    const x = Math.floor((i % f.width) / cell);
    const y = Math.floor(Math.floor(i / f.width) / cell);
    grid[y * w + x] = 1;
  }
  const components: { extent: number; points: Point[] }[] = [];
  const stack: number[] = [];
  for (let start = 0; start < grid.length; start++) {
    if (grid[start] !== 1) continue;
    const points: Point[] = [];
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    grid[start] = 2;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w;
      const y = Math.floor(i / w);
      points.push({ x: (x + 0.5) * cell, y: (y + 0.5) * cell });
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (grid[j] === 1) { grid[j] = 2; stack.push(j); }
        }
    }
    if (points.length > 25) components.push({ extent: (x1 - x0) * (y1 - y0), points });
  }
  return components.sort((a, b) => b.extent - a.extent).slice(0, count).map((c) => c.points);
}

// --- 2./4. Verfeinerung --------------------------------------------------

/** Bildpunkt auf einer bekannten Linie: Ring mit Radius oder Feldgrenze mit Winkel. */
type Constraint = Point & ({ radius: number } | { normal: Point });

function index(f: Features, H: Mat3, p: Point): number {
  const q = apply(H, p.x, p.y);
  const x = Math.round(q.x), y = Math.round(q.y);
  return x < 0 || y < 0 || x >= f.width || y >= f.height ? -1 : y * f.width + x;
}

const RING_EDGES: { radius: number; outside: boolean }[] = [
  { radius: RADII.doubleOuter, outside: true },
  { radius: RADII.doubleInner, outside: false },
  { radius: RADII.tripleOuter, outside: true },
  { radius: RADII.tripleInner, outside: false },
];

/** Sucht nahe der erwarteten Ringe die Kante zwischen Farbe und Nicht-Farbe. */
function ringConstraints(f: Features, H: Mat3, windowMm: number, edges = RING_EDGES): Constraint[] {
  const out: Constraint[] = [];
  const step = 0.5;
  // So viel muss beidseits der Kante einheitlich sein
  const support = 6;
  const minContrast = support * 0.7;
  for (const { radius, outside } of edges) {
    for (let angle = 0; angle < 360; angle += 3) {
      const n = Math.round((2 * (windowMm + support * step)) / step) + 1;
      const isColor: number[] = [];
      for (let k = 0; k < n; k++) {
        const i = index(f, H, polar(angle, radius - windowMm - support * step + k * step));
        isColor.push(i >= 0 && f.color[i] ? 1 : 0);
      }
      let best = -1;
      let bestScore = -Infinity;
      for (let k = support; k < n - support; k++) {
        let inner = 0, outer = 0;
        for (let s = 1; s <= support; s++) { inner += isColor[k - s]; outer += isColor[k + s - 1]; }
        const contrast = outside ? inner - outer : outer - inner;
        // Nähe zur Erwartung entscheidet nur bei Gleichstand
        const score = contrast - Math.abs(k - n / 2) * 0.01;
        if (contrast >= minContrast && score > bestScore) { bestScore = score; best = k; }
      }
      if (best < 0) continue;
      const r = radius - windowMm - support * step + (best - 0.5) * step;
      const b = polar(angle, r);
      out.push({ ...apply(H, b.x, b.y), radius });
    }
  }
  return out;
}

/** Sucht nahe der erwarteten Feldgrenzen den Wechsel zwischen hell und dunkel. */
function spokeConstraints(f: Features, H: Mat3, windowMm: number): Constraint[] {
  const out: Constraint[] = [];
  const step = 0.5;
  const support = 6;
  for (let s = 0; s < 20; s++) {
    const angle = s * 18 + 9;
    const dir = polar(angle, 1);
    const normal = { x: -dir.y, y: dir.x }; // im Uhrzeigersinn
    for (const radius of [45, 55, 65, 75, 85, 92, 114, 122, 130, 138, 146, 154]) {
      // Nie bis in die Nachbarfelder suchen
      const w = Math.min(windowMm, radius * 0.12);
      const n = Math.round((2 * (w + support * step)) / step) + 1;
      const values: number[] = [];
      for (let k = 0; k < n; k++) {
        const t = -w - support * step + k * step;
        const i = index(f, H, { x: dir.x * radius + normal.x * t, y: dir.y * radius + normal.y * t });
        values.push(i < 0 ? NaN : f.luma[i]);
      }
      let best = -1;
      let bestStep = 18;
      for (let k = support; k < n - support; k++) {
        let before = 0, after = 0;
        for (let j = 1; j <= support; j++) { before += values[k - j]; after += values[k + j - 1]; }
        // Gerade Felder (20, 18, ...) sind dunkel, also wird es dahinter heller
        const contrast = ((s % 2 === 0 ? after - before : before - after)) / support;
        if (contrast > bestStep) { bestStep = contrast; best = k; }
      }
      if (best < 0) continue;
      const t = -w - support * step + (best - 0.5) * step;
      out.push({
        ...apply(H, dir.x * radius + normal.x * t, dir.y * radius + normal.y * t),
        normal,
      });
    }
  }
  return out;
}

function residual(G: Mat3, c: Constraint): number {
  const p = apply(G, c.x, c.y);
  return 'radius' in c ? Math.hypot(p.x, p.y) - c.radius : p.x * c.normal.x + p.y * c.normal.y;
}

/** Robuste kleinste Quadrate (Levenberg-Marquardt) über die Abweichung in mm. */
function fit(H: Mat3, constraints: Constraint[], scaleMm: number): Mat3 {
  // Bildkoordinaten um den Bull normieren, damit alle Parameter ähnlich gross sind
  const c = apply(H, 0, 0);
  const e = apply(H, RADII.doubleOuter, 0);
  const size = Math.max(1, Math.hypot(e.x - c.x, e.y - c.y));
  const N: Mat3 = [1 / size, 0, -c.x / size, 0, 1 / size, -c.y / size, 0, 0, 1];
  const pts = constraints.map((k) => ({ ...k, ...apply(N, k.x, k.y) }) as Constraint);
  let G = normalize(invert(multiply(N, H)));

  const cost = (m: Mat3) => {
    let sum = 0;
    for (const p of pts) {
      const r = residual(m, p) / scaleMm;
      sum += Math.log1p(r * r);
    }
    return Number.isFinite(sum) ? sum : Infinity;
  };

  let lambda = 1e-3;
  let current = cost(G);
  for (let iter = 0; iter < 25; iter++) {
    const JtJ = Array.from({ length: 8 }, () => new Array(8).fill(0));
    const Jtr = new Array(8).fill(0);
    const steps = G.slice(0, 8).map((v) => 1e-5 * (1 + Math.abs(v)));
    const shifted = steps.map((s, k) => G.map((v, i) => (i === k ? v + s : v)) as Mat3);
    for (const p of pts) {
      const r = residual(G, p);
      const weight = 1 / (1 + (r / scaleMm) ** 2);
      const J = shifted.map((m, k) => (residual(m, p) - r) / steps[k]);
      for (let a = 0; a < 8; a++) {
        Jtr[a] += weight * J[a] * r;
        for (let b = 0; b < 8; b++) JtJ[a][b] += weight * J[a] * J[b];
      }
    }
    let improved = false;
    for (let attempt = 0; attempt < 6; attempt++) {
      const damped = JtJ.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lambda) + 1e-9 : v)));
      const delta = solve(damped, Jtr.map((v) => -v));
      const next = delta && (G.map((v, i) => (i < 8 ? v + delta[i] : v)) as Mat3);
      const nextCost = next ? cost(next) : Infinity;
      if (next && nextCost < current) {
        improved = current - nextCost > 1e-7 * current;
        G = next;
        current = nextCost;
        lambda = Math.max(1e-9, lambda * 0.2);
        break;
      }
      lambda *= 8;
    }
    if (!improved) break;
  }
  return normalize(invert(multiply(G, N)));
}

/** Liegt die Scheibe sinnvoll im Bild (nicht umgeklappt, entartet oder winzig)? */
function plausible(f: Features, H: Mat3): boolean {
  if (!H.every(Number.isFinite)) return false;
  let area = 0;
  let previous = apply(H, polar(350, RADII.doubleOuter).x, polar(350, RADII.doubleOuter).y);
  for (let a = 0; a < 360; a += 10) {
    const b = polar(a, RADII.doubleOuter);
    if (H[6] * b.x + H[7] * b.y + H[8] <= 0.2) return false;
    const p = apply(H, b.x, b.y);
    area += previous.x * p.y - p.x * previous.y;
    previous = p;
  }
  area /= 2;
  return area > 4000 && area < f.width * f.height * 3;
}

// --- 3. Drehung ----------------------------------------------------------

/** Wie gut Rot/Grün bei dieser Drehung passt (-1 bis 1). */
function parityScore(f: Features, H: Mat3): number {
  let score = 0, n = 0;
  for (let s = 0; s < 20; s++)
    for (const offset of [-6, -3, 0, 3, 6])
      for (const radius of [103, 166]) {
        const i = index(f, H, polar(s * 18 + offset, radius));
        if (i < 0 || !f.color[i]) continue;
        n++;
        score += f.color[i] === (s % 2 === 0 ? RED : GREEN) ? 1 : -1;
      }
  return n < 30 ? -1 : score / n;
}

/** So breit ist die Zahl jedes Feldes ungefähr gedruckt; die 1 ist schmal. */
const NUMBER_WIDTHS = DARTBOARD_ORDER.map((n) =>
  [...String(n)].reduce((sum, digit) => sum + (digit === '1' ? 0.5 : 1), 0)
);

function standardize(values: number[]): number[] {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sigma = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length) || 1;
  return values.map((v) => (v - mean) / sigma);
}

/**
 * Wie gut der Zahlenring zu dieser Drehung passt (-1 bis 1): zweistellige Zahlen
 * bedecken mehr Fläche als einstellige. Zum Lesen der Zahlen reicht das nicht, um
 * „20 oben“ von „20 links“ zu unterscheiden schon.
 */
function numberScore(f: Features, H: Mat3): number {
  const ink: number[] = [];
  for (let s = 0; s < 20; s++) {
    const values: number[] = [];
    let total = 0;
    for (let offset = -8.5; offset <= 8.5; offset += 0.5)
      for (let radius = 176; radius <= 212; radius += 1.5) {
        total++;
        const i = index(f, H, polar(s * 18 + offset, radius));
        if (i >= 0) values.push(f.luma[i]);
      }
    if (values.length < total * 0.7) {
      ink.push(NaN); // Feld ragt aus dem Bild
      continue;
    }
    const ground = values.sort((a, b) => a - b)[Math.floor(values.length * 0.3)];
    ink.push(values.filter((v) => v > ground + 35).length / values.length);
  }
  const seen = ink.filter(Number.isFinite);
  if (seen.length < 14) return 0;
  const mean = seen.reduce((a, b) => a + b, 0) / seen.length;
  const measured = standardize(ink.map((v) => (Number.isFinite(v) ? v : mean)));
  const expected = standardize(NUMBER_WIDTHS);
  return measured.reduce((sum, v, i) => sum + v * expected[i], 0) / 20;
}

/** Richtung im Bild, in die die Board-Achse nach oben zeigt. Im Raum statt im Bild
 * gerechnet, damit ein schräger Blick nicht wie eine gedrehte Scheibe aussieht. */
export function upDirection(H: Mat3, width: number, height: number): Point {
  const x = (width / 2) * H[7] - H[1];
  const y = (height / 2) * H[7] - H[4];
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

const SIDES: Point[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }];
/** So deutlich muss der Zahlenring für eine liegende Kamera sprechen. */
const MIN_NUMBER_SCORE = 0.15;
const MIN_NUMBER_LEAD = 0.07;

function orient(f: Features, H: Mat3, up?: Point): Mat3 {
  let best = H;
  let bestScore = -Infinity;
  for (let a = 0; a < 36; a += 1.5) {
    const turned = multiply(H, rotation(a));
    const score = parityScore(f, turned);
    if (score > bestScore) { bestScore = score; best = turned; }
  }
  // Zehn Lagen sehen gleich aus. Leicht seitlich gekippt (über ca. 10°) bleibt
  // das mehrdeutig, dann hilft ein Tipp auf die 20.
  const turns = Array.from({ length: 10 }, (_, k) => multiply(best, rotation(k * 36)));
  const towards = (side: Point) => {
    const share = (m: Mat3) => {
      const d = upDirection(m, f.width, f.height);
      return d.x * side.x + d.y * side.y;
    };
    return turns.reduce((a, b) => (share(b) > share(a) ? b : a));
  };
  if (up) return towards(up);

  // Liegt das Handy quer, ohne dass sich das Bild mitdreht, zeigt die 20 zur Seite
  const [upright, ...lying] = SIDES.map(towards).map((m) => ({ m, score: numberScore(f, m) }));
  const other = lying.reduce((a, b) => (b.score > a.score ? b : a));
  return other.score > MIN_NUMBER_SCORE && other.score > upright.score + MIN_NUMBER_LEAD ? other.m : upright.m;
}

/** Dreht die Lage so, dass die 20 möglichst nah am angetippten Bildpunkt liegt. */
export function turnTo(H: Mat3, tapped: Point): Mat3 {
  const p = apply(invert(H), tapped.x, tapped.y);
  const steps = Math.round(toPolar(p).angle / 36);
  return normalize(multiply(H, rotation(steps * 36)));
}

// --- 5. Kontrolle --------------------------------------------------------

function confidence(f: Features, H: Mat3): number {
  let ringOk = 0, rings = 0;
  const light: number[] = [];
  const dark: number[] = [];
  for (let s = 0; s < 20; s++) {
    for (const offset of [-6.5, 0, 6.5]) {
      for (const radius of [101, 103, 105, 164, 166, 168]) {
        const i = index(f, H, polar(s * 18 + offset, radius));
        rings++;
        if (i >= 0 && f.color[i] === (s % 2 === 0 ? RED : GREEN)) ringOk++;
      }
      for (const radius of [40, 60, 80, 94, 112, 125, 140, 157]) {
        const i = index(f, H, polar(s * 18 + offset, radius));
        (s % 2 === 0 ? dark : light).push(i < 0 || f.color[i] ? NaN : f.luma[i]);
      }
    }
  }
  const mean = (v: number[]) => {
    const ok = v.filter(Number.isFinite);
    return ok.reduce((a, b) => a + b, 0) / Math.max(1, ok.length);
  };
  const threshold = (mean(light) + mean(dark)) / 2;
  const bedOk = light.filter((v) => v > threshold).length + dark.filter((v) => v < threshold).length;
  return Math.min(ringOk / rings, bedOk / (light.length + dark.length));
}

function refineFeatures(f: Features, start: Mat3, windows: number[]): Mat3 {
  let H = start;
  for (const w of windows) {
    const constraints = [...ringConstraints(f, H, w), ...spokeConstraints(f, H, w)];
    if (constraints.length < 60) return H;
    const next = fit(H, constraints, Math.max(1, w / 4));
    if (!plausible(f, next)) return H;
    H = next;
  }
  return H;
}

/** Verbessert eine ungefähre Lage (von Hand gesetzt oder von vorhin). */
export function refineCalibration(image: RgbaImage, start: Mat3): Calibration {
  const f = extractFeatures(image);
  const H = refineFeatures(f, start, [8, 5, 3, 3]);
  const before = confidence(f, start);
  const after = confidence(f, H);
  return after >= before ? { H, confidence: after } : { H: start, confidence: before };
}

/**
 * Sucht die Scheibe im ganzen Bild. Null, wenn nichts Passendes gefunden wurde.
 * `up`: Richtung der 20 im Bild, falls sie schon bekannt ist.
 */
export function findBoard(image: RgbaImage, up?: Point): Calibration | null {
  const f = extractFeatures(image);
  let best: Calibration | null = null;
  for (const candidate of candidates(f)) {
    let H = candidate;
    if (!plausible(f, H)) continue;
    // Erst nur Ringe: dafür muss die Drehung noch nicht bekannt sein
    for (const w of [26, 16, 10, 6]) {
      const constraints = ringConstraints(f, H, w);
      if (constraints.length < 60) break;
      const next = fit(H, constraints, w / 4);
      if (!plausible(f, next)) break;
      H = next;
    }
    H = refineFeatures(f, orient(f, H, up), [8, 5, 3, 3]);
    const result = { H: normalize(H), confidence: confidence(f, H) };
    if (!best || result.confidence > best.confidence) best = result;
    if (best.confidence > 0.96) break;
  }
  return best && best.confidence > 0.5 ? best : null;
}
