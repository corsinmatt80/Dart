/**
 * Bemerkt bleibende Änderungen am Board: etwas bewegt sich, dann wird das Bild
 * wieder ruhig und sieht anders aus als vorher. Arbeitet auf kleinen
 * Graustufenbildern des Board-Ausschnitts.
 */
export interface GrayImage {
  data: Uint8Array;
  width: number;
  height: number;
}

export interface Change {
  /** Anteil veränderter Pixel, 0–1 */
  fraction: number;
  /** Veränderter Bereich, relativ zum Bild (0–1) */
  box: { x: number; y: number; width: number; height: number };
}

export type ChangeState = 'bewegung' | 'ruhig' | 'verdeckt';

export const CHANGE_DEFAULTS = {
  /** So lange muss das Bild ruhig sein. */
  stableMs: 500,
  /** Helligkeitsunterschied, ab dem ein Pixel als verändert gilt. */
  threshold: 18,
  /** Mehr bewegte Pixel als dieser Anteil = Bewegung. */
  motion: 0.0008,
  /** Kleinste Änderung, die gemeldet wird (Anteil der Pixel). */
  minChange: 0.0006,
  /** Darüber steht jemand im Bild. */
  maxChange: 0.15,
  /** Bleibt eine grosse Änderung so lange ruhig, ist es z. B. neues Licht. */
  acceptLargeMs: 8000,
};

export class ChangeDetector {
  state: ChangeState = 'bewegung';
  private reference: Float32Array | null = null;
  private previous: GrayImage | null = null;
  private stableSince: number | null = null;

  /** `zone`: nur Pixel mit 1 zählen; gleiche Grösse wie die Bilder */
  constructor(private options = CHANGE_DEFAULTS, private zone: Uint8Array | null = null) {}

  /** Meldet eine Änderung genau einmal, sobald das Bild ruhig ist. */
  push(raw: GrayImage, now: number): Change | null {
    const image = blur(raw);
    const { previous, options } = this;
    this.previous = image;
    if (!previous || previous.data.length !== image.data.length) return null;

    if (compare(previous.data, image, options.threshold, this.zone).fraction > options.motion) {
      this.stableSince = null;
      this.state = 'bewegung';
      return null;
    }
    this.stableSince ??= now;
    const stableFor = now - this.stableSince;
    if (stableFor < options.stableMs) return null;

    if (!this.reference) {
      this.reference = Float32Array.from(image.data);
      this.state = 'ruhig';
      return null;
    }

    const change = compare(this.reference, image, options.threshold, this.zone);
    if (change.fraction > options.maxChange && stableFor < options.acceptLargeMs) {
      this.state = 'verdeckt';
      return null;
    }
    this.state = 'ruhig';
    if (change.fraction > options.maxChange) {
      this.reference = Float32Array.from(image.data);
      return null;
    }
    if (change.fraction < options.minChange) {
      // Langsame Lichtänderungen mitnehmen
      for (let i = 0; i < image.data.length; i++)
        this.reference[i] += (image.data[i] - this.reference[i]) * 0.05;
      return null;
    }
    this.reference = Float32Array.from(image.data);
    return change;
  }
}

/** So viel darf das leere Board flimmern (gemessen bis 0,04 %); ein einzelner Dart verändert über 0,4 %. */
const MAX_EMPTY = CHANGE_DEFAULTS.minChange;
/** So viele Bilder hintereinander muss das Board leer aussehen. */
const EMPTY_SAMPLES = 2;

/**
 * Merkt beim Ziehen sofort, dass das Board wieder leer ist, ohne auf ein ruhiges
 * Bild zu warten. Ist das Handy verrutscht, meldet er nichts; dann entscheidet der
 * genauere, langsamere `ThrowTracker`.
 */
export class PullWatcher {
  private empty: Float32Array | null = null;
  private renew = true;
  private armed = false;
  private count = 0;

  constructor(private zone: Uint8Array | null = null) {}

  /** Ein Dart steckt: ab jetzt aufs leere Board warten. */
  arm() {
    this.armed = true;
    this.count = 0;
  }

  /** Das Board ist sicher leer: das nächste ruhige Bild zeigt, wie es aussieht. */
  reset() {
    this.armed = false;
    this.renew = true;
  }

  /** Meldet genau einmal, dass alle Darts weg sind. */
  push(raw: GrayImage, calm: boolean): boolean {
    const image = blur(raw);
    if (!this.empty || (this.renew && !this.armed)) {
      if (!calm || this.armed) return false;
      this.empty = Float32Array.from(image.data);
      this.renew = false;
      return false;
    }
    const isEmpty = compare(this.empty, image, CHANGE_DEFAULTS.threshold, this.zone).fraction < MAX_EMPTY;
    if (!this.armed) {
      // Langsame Lichtänderungen mitnehmen
      if (isEmpty && calm)
        for (let i = 0; i < image.data.length; i++) this.empty[i] += (image.data[i] - this.empty[i]) * 0.05;
      return false;
    }
    this.count = isEmpty ? this.count + 1 : 0;
    if (this.count < EMPTY_SAMPLES) return false;
    this.armed = false;
    return true;
  }
}

function blur({ data, width, height }: GrayImage): GrayImage {
  const out = new Uint8Array(data);
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      out[i] =
        (data[i - width - 1] + data[i - width] + data[i - width + 1] +
          data[i - 1] + data[i] + data[i + 1] +
          data[i + width - 1] + data[i + width] + data[i + width + 1]) / 9;
    }
  return { data: out, width, height };
}

function compare(
  a: ArrayLike<number>,
  { data: b, width, height }: GrayImage,
  threshold: number,
  zone: Uint8Array | null
): Change {
  // Gleichmässige Helligkeitsänderung (Belichtungsautomatik) herausrechnen
  let sumA = 0, sumB = 0;
  for (let i = 0; i < b.length; i++) { sumA += a[i]; sumB += b[i]; }
  const gain = Math.min(1.3, Math.max(0.77, (sumA + 1) / (sumB + 1)));

  const mask = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++)
    mask[i] = (!zone || zone[i]) && Math.abs(a[i] - b[i] * gain) > threshold ? 1 : 0;

  let count = 0, x0 = width, x1 = -1, y0 = height, y1 = -1;
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (!mask[i]) continue;
      // Einzelne Pixel sind Rauschen
      const neighbours =
        mask[i - width - 1] + mask[i - width] + mask[i - width + 1] + mask[i - 1] +
        mask[i + 1] + mask[i + width - 1] + mask[i + width] + mask[i + width + 1];
      if (neighbours < 3) continue;
      count++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  return {
    fraction: count / b.length,
    box: count
      ? { x: x0 / width, y: y0 / height, width: (x1 - x0 + 1) / width, height: (y1 - y0 + 1) / height }
      : { x: 0, y: 0, width: 0, height: 0 },
  };
}
