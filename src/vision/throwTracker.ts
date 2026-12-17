import { IDENTITY, align, between, warp } from './align';
import { boardBounds, hitAt } from './board';
import { RgbaImage } from './calibrate';
import { Box, TipResult, difference, findTip } from './findTip';
import { Mat3, Point, apply, invert, multiply, normalize } from './homography';

export type BoardEvent = {
  /** Lage des Boards in diesem Bild; folgt einem Handy, das langsam verrutscht */
  H: Mat3;
} & (
  /** `gezogen`: seit dem letzten Dart sind alle früheren verschwunden */
  | { type: 'dart'; found: TipResult; gezogen: boolean }
  /** Vielleicht ein Dart, aber zu verdeckt, um ihn zu zählen */
  | { type: 'unklar'; found: TipResult }
  /** Alle Darts sind weg */
  | { type: 'gezogen' }
  /** Hand, Schatten oder erst ein Teil der Darts gezogen */
  | { type: 'nichts' }
  /** Board nicht wiedergefunden: verdeckt oder Handy umgestellt */
  | { type: 'verloren' }
);

/** Es genügt, jedes soundsovielte Pixel anzusehen. */
const STEP = 4;
/** Höchstens dieser Anteil des Boards darf vom leeren Board abweichen. */
const MAX_EMPTY_DIFFERENCE = 0.003;
/** So viele Nachbarn müssen mit abweichen: Farbkanten flimmern nur punktweise, Darts sind Flächen. */
const MIN_NEIGHBOURS = 2;
/** Darunter könnte es auch der Schatten einer Hand sein. */
const SURE_STRENGTH = 850;

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}

/** Anteil der Board-Fläche, der sich vom leeren Board unterscheidet (ohne Schatten). */
export function occupied(empty: RgbaImage, image: RgbaImage, H: Mat3): number {
  const box = boardBounds(H, image.width, image.height, 0);
  const { solid } = difference(empty, image, box, STEP);
  const changed = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < box.width && y < box.height && solid[y * box.width + x] > 20;
  let count = 0;
  for (let y = 0; y < box.height; y += STEP)
    for (let x = 0; x < box.width; x += STEP) {
      if (!changed(x, y)) continue;
      let neighbours = 0;
      for (const dy of [-STEP, 0, STEP])
        for (const dx of [-STEP, 0, STEP]) if ((dx || dy) && changed(x + dx, y + dy)) neighbours++;
      if (neighbours >= MIN_NEIGHBOURS) count++;
    }
  return (count * STEP * STEP) / (box.width * box.height);
}

/**
 * Deutet die Bilder des ruhigen Boards der Reihe nach. Das erste Bild muss das
 * leere Board zeigen.
 */
export class ThrowTracker {
  /** Erkannte Darts seit dem letzten Ziehen, in Pixeln des leeren Bildes */
  private darts: { tip: Point; tail: Point }[] = [];
  private previous: RgbaImage;
  /** Bewegung seit dem leeren Bild, für das vorige Bild */
  private motion = IDENTITY;
  /** Änderungen aus Bildern, in denen das Board nicht zu finden war */
  private missed: Box | null = null;

  constructor(private empty: RgbaImage, private H: Mat3) {
    this.previous = empty;
  }

  /**
   * Nach `nichts` oder `unklar` lohnt sich kurz darauf ein zweiter Blick mit
   * `final`: oft war nur noch eine Hand im Bild oder die Kamera passte sich an.
   */
  push(image: RgbaImage, change: Box, final = false): BoardEvent {
    const motion = align(this.empty, image, this.H, this.motion);
    if (this.missed) change = union(this.missed, change);
    if (!motion) {
      this.missed = change;
      return { type: 'verloren', H: normalize(multiply(this.motion, this.H)) };
    }
    this.missed = null;
    const H = normalize(multiply(motion, this.H));
    const before = warp(this.previous, between(this.motion, motion));
    const empty = this.previous === this.empty ? before : warp(this.empty, motion);
    const last = { previous: this.previous, motion: this.motion };
    this.previous = image;
    this.motion = motion;

    const found = findTip(before, image, H, change, empty);
    if (found && found.strength >= SURE_STRENGTH) {
      const gezogen = this.darts.length > 0 && !this.darts.some((d) => this.stillThere(d, empty, image, motion));
      if (gezogen) this.darts = [];
      const back = invert(motion);
      const { tip, direction } = found;
      this.darts.push({
        tip: apply(back, tip.x, tip.y),
        tail: apply(back, tip.x - direction.x * found.lengthPx, tip.y - direction.y * found.lengthPx),
      });
      return { type: 'dart', found, gezogen, H };
    }

    if (occupied(empty, image, H) < MAX_EMPTY_DIFFERENCE) {
      // Das neue Bild übernimmt langsame Lichtänderungen und die aktuelle Lage
      this.empty = image;
      this.H = H;
      this.motion = IDENTITY;
      const had = this.darts.length > 0;
      this.darts = [];
      return { type: had ? 'gezogen' : 'nichts', H };
    }
    const onBoard = found && hitAt(apply(invert(H), found.tip.x, found.tip.y)).value > 0;
    if (!onBoard) return { type: 'nichts', H };
    if (!final) {
      // Noch nicht abhaken: der zweite Blick vergleicht wieder mit dem Bild davor
      this.previous = last.previous;
      this.motion = last.motion;
      this.missed = change;
    }
    return { type: 'unklar', found, H };
  }

  /** Steckt ein früher erkannter Dart noch? */
  private stillThere(dart: { tip: Point; tail: Point }, empty: RgbaImage, image: RgbaImage, motion: Mat3): boolean {
    const a = apply(motion, dart.tip.x, dart.tip.y), b = apply(motion, dart.tail.x, dart.tail.y);
    let changed = 0, n = 0;
    for (let t = 0.1; t < 0.9; t += 0.02) {
      const x = Math.round(a.x + (b.x - a.x) * t) - 1, y = Math.round(a.y + (b.y - a.y) * t) - 1;
      if (x < 0 || y < 0 || x + 3 > image.width || y + 3 > image.height) continue;
      const { solid } = difference(empty, image, { x, y, width: 3, height: 3 });
      n++;
      if (Math.max(...solid) > 12) changed++;
    }
    return n > 0 && changed / n > 0.35;
  }
}
