import { DARTBOARD_ORDER, HitData } from '../games/types';
import { Mat3, Point, apply } from './homography';

/**
 * Board-Koordinaten: Millimeter, Ursprung im Bull, x nach rechts, y nach unten,
 * die 20 oben. Winkel in Grad im Uhrzeigersinn ab der Mitte der 20.
 * `H` bildet Board auf Bild ab, `G` (die Inverse) Bild auf Board.
 */
export const RADII = {
  innerBull: 6.35,
  outerBull: 15.9,
  tripleInner: 99,
  tripleOuter: 107,
  doubleInner: 162,
  doubleOuter: 170,
  /** Aussenrand der Scheibe samt Zahlenring. */
  board: 225.5,
} as const;

export function polar(angleDeg: number, radius: number): Point {
  const a = (angleDeg * Math.PI) / 180;
  return { x: radius * Math.sin(a), y: -radius * Math.cos(a) };
}

export function toPolar(p: Point): { angle: number; radius: number } {
  const angle = (Math.atan2(p.x, -p.y) * 180) / Math.PI;
  return { angle: (angle + 360) % 360, radius: Math.hypot(p.x, p.y) };
}

/** Feld an einer Board-Position; ausserhalb des Double-Rings ein Fehlwurf. */
export function hitAt(p: Point): HitData {
  const { angle, radius } = toPolar(p);
  if (radius > RADII.doubleOuter) return { value: 0, multiplier: 1, points: 0 };
  if (radius <= RADII.innerBull) return { value: 25, multiplier: 2, points: 50 };
  if (radius <= RADII.outerBull) return { value: 25, multiplier: 1, points: 25 };
  const value = DARTBOARD_ORDER[Math.floor((angle + 9) / 18) % 20];
  const multiplier =
    radius >= RADII.doubleInner
      ? 2
      : radius >= RADII.tripleInner && radius <= RADII.tripleOuter
        ? 3
        : 1;
  return { value, multiplier, points: value * multiplier };
}

/** Abstand zum nächsten Draht in mm; kleine Werte heissen: Feld unsicher. */
export function wireDistance(p: Point): number {
  const { angle, radius } = toPolar(p);
  const rings = [
    RADII.innerBull, RADII.outerBull, RADII.tripleInner,
    RADII.tripleOuter, RADII.doubleInner, RADII.doubleOuter,
  ];
  let best = Math.min(...rings.map((r) => Math.abs(radius - r)));
  if (radius > RADII.outerBull && radius < RADII.doubleOuter) {
    const inSector = (angle + 9) % 18;
    const toSpoke = Math.min(inSector, 18 - inSector);
    best = Math.min(best, radius * Math.sin((toSpoke * Math.PI) / 180));
  }
  return best;
}

export function hitLabel(hit: { value: number; multiplier: number }, miss = 'Daneben'): string {
  if (hit.value === 0) return miss;
  if (hit.value === 25) return hit.multiplier === 2 ? 'Bullseye' : 'Bull';
  return `${['', '', 'D', 'T'][hit.multiplier]}${hit.value}`;
}

/** Rechteck im Bild, das die Scheibe samt Rand (`marginMm`) enthält. */
export function boardBounds(H: Mat3, width: number, height: number, marginMm: number) {
  const pts = Array.from({ length: 36 }, (_, i) => {
    const p = polar(i * 10, RADII.board + marginMm);
    return apply(H, p.x, p.y);
  });
  const x0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.x))));
  const y0 = Math.max(0, Math.floor(Math.min(...pts.map((p) => p.y))));
  const x1 = Math.min(width, Math.ceil(Math.max(...pts.map((p) => p.x))));
  const y1 = Math.min(height, Math.ceil(Math.max(...pts.map((p) => p.y))));
  return { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) };
}

/** Wie gut die Aufstellung ist: Auflösung und ungefährer Blickwinkel. */
export function viewQuality(H: Mat3): { pxPerMm: number; tiltDeg: number } {
  // Kleinster und grösster lokaler Massstab im Bull (Singulärwerte der Ableitung)
  const c = apply(H, 0, 0);
  const dx = apply(H, 1, 0);
  const dy = apply(H, 0, 1);
  const a = dx.x - c.x, b = dy.x - c.x, d = dx.y - c.y, e = dy.y - c.y;
  const sum = a * a + b * b + d * d + e * e;
  const det = Math.abs(a * e - b * d);
  const root = Math.sqrt(Math.max(0, sum * sum - 4 * det * det));
  const max = Math.sqrt((sum + root) / 2);
  const min = Math.sqrt(Math.max(0, (sum - root) / 2));
  return { pxPerMm: min, tiltDeg: (Math.acos(Math.min(1, min / max)) * 180) / Math.PI };
}
