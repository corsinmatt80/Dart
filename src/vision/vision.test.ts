import { readFileSync } from 'node:fs';
import jpeg from 'jpeg-js';
import { describe, expect, it } from 'vitest';
import { hitAt, hitLabel, polar, viewQuality, wireDistance } from './board';
import { MIN_CONFIDENCE, RgbaImage, findBoard, refineCalibration, turnTo, upDirection } from './calibrate';
import { ChangeDetector, GrayImage, PullWatcher } from './changeDetector';
import { dartDirection, findTip } from './findTip';
import { ThrowTracker } from './throwTracker';
import { Mat3, apply, fromFourPoints, invert, multiply, rotation, translation } from './homography';

/** Kamera mit gegebenem Blickwinkel auf ein Board in 1,3 m Abstand. */
function camera(yaw: number, pitch: number, roll: number, pxPerMm: number, width: number, height: number): Mat3 {
  const r = Math.PI / 180;
  const [cy, sy, cp, sp] = [Math.cos(yaw * r), Math.sin(yaw * r), Math.cos(pitch * r), Math.sin(pitch * r)];
  const distance = 1300;
  const f = pxPerMm * distance;
  const view: Mat3 = [f * cy, 0, 0, f * sy * sp, f * cp, 0, -sy * cp, sp, distance];
  return multiply(translation(width / 2, height / 2), multiply(rotation(roll), view));
}

/** Künstliche Scheibe mit violettem Rand und etwas Rauschen. */
function render(H: Mat3, width: number, height: number, brightness = 1): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  const G = invert(H);
  let seed = 1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = apply(G, x, y);
      const radius = Math.hypot(p.x, p.y);
      const hit = hitAt(p);
      const sector = Math.floor((((Math.atan2(p.x, -p.y) * 180) / Math.PI + 369) % 360) / 18);
      let c = [185, 185, 180];
      if (radius < 340) c = [160, 80, 170];
      if (radius < 225) c = [25, 25, 25];
      if (radius < 170) c = sector % 2 ? [220, 200, 160] : [25, 25, 25];
      if (hit.multiplier > 1) c = sector % 2 ? [25, 145, 65] : [205, 30, 45];
      if (radius < 15.9) c = [25, 145, 65];
      if (radius < 6.35) c = [205, 30, 45];
      seed = (seed * 16807) % 2147483647;
      const noise = (seed % 13) - 6;
      data.set([...c.map((v) => v * brightness + noise), 255], (y * width + x) * 4);
    }
  return { data, width, height };
}

/** Anteil der Testpunkte, die mit der gefundenen Lage im richtigen Feld landen. */
function accuracy(found: Mat3, truth: Mat3): number {
  const G = invert(found);
  let ok = 0, n = 0;
  for (let a = 2; a < 360; a += 4)
    for (const radius of [3, 11, 50, 80, 103, 130, 150, 166]) {
      const p = polar(a, radius);
      const image = apply(truth, p.x, p.y);
      n++;
      if (hitLabel(hitAt(apply(G, image.x, image.y))) === hitLabel(hitAt(p))) ok++;
    }
  return ok / n;
}

describe('Board-Geometrie', () => {
  it('ordnet Positionen den Feldern zu', () => {
    const label = (angle: number, radius: number) => hitLabel(hitAt(polar(angle, radius)));
    expect(label(0, 103)).toBe('T20');
    expect(label(0, 166)).toBe('D20');
    expect(label(18, 130)).toBe('1');
    expect(label(90, 50)).toBe('6');
    expect(label(180, 103)).toBe('T3');
    expect(label(270, 166)).toBe('D11');
    expect(label(351.5, 130)).toBe('20');
    expect(label(350.5, 130)).toBe('5');
    expect(label(0, 3)).toBe('Bullseye');
    expect(label(0, 10)).toBe('Bull');
    expect(label(0, 171)).toBe('Daneben');
  });

  it('misst den Abstand zum nächsten Draht', () => {
    expect(wireDistance(polar(0, 103))).toBeCloseTo(4);
    expect(wireDistance(polar(9, 130))).toBeCloseTo(0);
    expect(wireDistance(polar(8, 130))).toBeCloseTo(2.27, 1);
  });

  it('bestimmt eine Abbildung aus vier Punkten', () => {
    const H = camera(30, 10, 5, 1.5, 1280, 720);
    const corners = [9, 99, 189, 279].map((a) => polar(a, 170));
    const found = fromFourPoints(corners, corners.map((p) => apply(H, p.x, p.y)))!;
    expect(accuracy(found, H)).toBe(1);
    expect(viewQuality(camera(40, 0, 0, 1.5, 1280, 720)).tiltDeg).toBeCloseTo(40, 0);
  });
});

describe('findBoard', () => {
  it.each([
    [0, 0, 0, 1.4, 1],
    [40, 0, 0, 1.2, 1],
    [-45, 10, 8, 1.2, 0.8],
    [30, -15, -8, 1.0, 0.5],
    [-60, 0, 0, 1.4, 1],
  ])('findet das Board bei %i° seitlich, %i° geneigt, %i° gedreht', (yaw, pitch, roll, size, light) => {
    const truth = camera(yaw, pitch, roll, size, 960, 720);
    const found = findBoard(render(truth, 960, 720, light))!;
    expect(found.confidence).toBeGreaterThan(MIN_CONFIDENCE);
    expect(accuracy(found.H, truth)).toBeGreaterThan(0.99);
  });

  it('meldet ohne Board nichts Verlässliches', () => {
    const image = render(translation(-5000, -5000), 640, 480);
    expect(findBoard(image)).toBeNull();
  });

  it('rastet eine ungefähr gesetzte Lage ein', () => {
    const truth = camera(35, 0, 0, 1.3, 960, 720);
    const shifted = multiply(translation(5, -4), truth);
    const found = refineCalibration(render(truth, 960, 720), shifted);
    expect(accuracy(shifted, truth)).toBeLessThan(0.9);
    expect(accuracy(found.H, truth)).toBeGreaterThan(0.99);
  });

  describe.each(['01', '02'])('echtes Foto %s', (name) => {
    const photo = jpeg.decode(readFileSync(`assets/dartboard-${name}.jpg`), {
      useTArray: true,
      maxMemoryUsageInMB: 1024,
    });
    /** Verkleinert und um Vierteldrehungen im Uhrzeigersinn gedreht; das JPEG selbst liegt mit der 20 links. */
    const turned = (quarters: number): RgbaImage => {
      const step = 4;
      const w = Math.floor(photo.width / step);
      const h = Math.floor(photo.height / step);
      const [width, height] = quarters % 2 ? [h, w] : [w, h];
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const [u, v] = [[x, y], [y, h - 1 - x], [w - 1 - x, h - 1 - y], [w - 1 - y, x]][quarters];
          const from = (v * photo.width + u) * step * 4;
          data.set(photo.data.subarray(from, from + 4), (y * width + x) * 4);
        }
      return { data, width, height };
    };

    it.each([
      ['oben', 1, 0, -1],
      ['rechts', 2, 1, 0],
      ['unten', 3, 0, 1],
      ['links', 0, -1, 0],
    ])('findet die 20 %s', (_, quarters, x, y) => {
      const image = turned(quarters);
      const found = findBoard(image)!;
      expect(found.confidence).toBeGreaterThan(0.95);
      const top = apply(found.H, 0, -170);
      const bull = apply(found.H, 0, 0);
      const length = Math.hypot(top.x - bull.x, top.y - bull.y);
      expect(((top.x - bull.x) * x + (top.y - bull.y) * y) / length).toBeGreaterThan(0.95);
    });
  });

  it('übernimmt die angetippte 20 und behält sie beim Weitersuchen', () => {
    // Ohne Zahlen auf dem Board ist nicht zu erkennen, dass die Kamera liegt
    const truth = camera(30, 5, 90, 1.3, 720, 960);
    const image = render(truth, 720, 960);
    const guess = findBoard(image)!;
    expect(accuracy(guess.H, truth)).toBeLessThan(0.3);
    const tap = apply(truth, 15, -190);
    const turnedH = turnTo(guess.H, tap);
    expect(accuracy(turnedH, truth)).toBeGreaterThan(0.95);
    const again = findBoard(image, upDirection(turnedH, 720, 960))!;
    expect(accuracy(again.H, truth)).toBeGreaterThan(0.95);
  });
});

describe('ChangeDetector', () => {
  const size = 200;
  const scene = (marks: [number, number, number, number][] = [], gain = 1): GrayImage => {
    const data = new Uint8Array(size * size);
    for (let i = 0; i < data.length; i++) data[i] = 100 * gain + ((i * 7919) % 5);
    for (const [x, y, w, h] of marks)
      for (let yy = y; yy < y + h; yy++)
        for (let xx = x; xx < x + w; xx++) data[yy * size + xx] = 200 * gain;
    return { data, width: size, height: size };
  };
  const dart: [number, number, number, number] = [50, 60, 5, 25];
  const person: [number, number, number, number] = [0, 0, 120, 200];

  /** Spielt Szenen von je `ms` Dauer ab und sammelt die gemeldeten Änderungen. */
  function run(detector: ChangeDetector, scenes: [GrayImage, number][]) {
    const changes = [];
    let now = 0;
    for (const [image, ms] of scenes)
      for (let t = 0; t < ms; t += 100) {
        const change = detector.push(image, (now += 100));
        if (change) changes.push(change);
      }
    return changes;
  }

  it('meldet einen neuen Dart genau einmal und an der richtigen Stelle', () => {
    const changes = run(new ChangeDetector(), [[scene(), 1500], [scene([dart]), 3000]]);
    expect(changes).toHaveLength(1);
    expect(changes[0].box.x * size).toBeCloseTo(50, -1);
    expect(changes[0].box.y * size).toBeCloseTo(60, -1);
  });

  it('ignoriert Personen, aber nicht den Dart, der danach steckt', () => {
    const detector = new ChangeDetector();
    expect(run(detector, [[scene(), 1500], [scene([person]), 2000]])).toHaveLength(0);
    expect(detector.state).toBe('verdeckt');
    expect(run(detector, [[scene([dart]), 1500]])).toHaveLength(1);
  });

  it('merkt sofort, wenn der letzte Dart gezogen ist', () => {
    const other: typeof dart = [120, 60, 5, 25];
    const watcher = new PullWatcher();
    const push = (image: GrayImage, calm = false) => watcher.push(image, calm);
    push(scene(), true);
    expect([push(scene()), push(scene())]).toEqual([false, false]); // noch kein Dart geworfen
    watcher.arm();
    const busy = [scene([dart, other]), scene([dart, person]), scene([dart]), scene([dart]), scene([person])];
    expect(busy.map((s) => push(s))).not.toContain(true);
    expect([push(scene()), push(scene()), push(scene())]).toEqual([false, true, false]);
  });

  it('ignoriert gleichmässige Helligkeitsänderungen', () => {
    expect(run(new ChangeDetector(), [[scene(), 1500], [scene([], 1.15), 2000]])).toHaveLength(0);
  });
});

describe('Spitzensuche', () => {
  const H = camera(35, 25, 5, 2.4, 1100, 1100);
  const before = render(H, 1100, 1100);

  /** Zeichnet einen Dart samt weichem Schatten ins Bild. */
  function throwDart(image: RgbaImage, angle: number, radius: number) {
    const after = { ...image, data: new Uint8ClampedArray(image.data) };
    const b = polar(angle, radius);
    const tip = apply(H, b.x, b.y);
    const u = dartDirection(H, tip, 1100, 1100);
    const box = { x0: 1100, y0: 1100, x1: 0, y1: 0 };
    for (let y = 0; y < 1100; y++)
      for (let x = 0; x < 1100; x++) {
        const i = (y * 1100 + x) * 4;
        // Schatten: 50 Grad von der Achse weg
        const c = Math.cos(0.87), s = Math.sin(0.87);
        const v = { x: u.x * c - u.y * s, y: u.x * s + u.y * c };
        const st = (tip.x - x) * v.x + (tip.y - y) * v.y, ss = Math.abs((tip.x - x) * v.y - (tip.y - y) * v.x);
        if (st > 0 && st < 200 && ss < 3 + st / 20)
          for (let k = 0; k < 3; k++) after.data[i + k] *= 0.65;
        const t = (tip.x - x) * u.x + (tip.y - y) * u.y, side = Math.abs((tip.x - x) * u.y - (tip.y - y) * u.x);
        const half = t < 0 ? -1 : t < 45 ? 2.5 : t < 160 ? 8 : t < 240 ? 4 : t < 300 ? 35 : -1;
        if (side > half) continue;
        after.data.set(t < 45 ? [75, 72, 70] : t < 160 ? [130, 110, 90] : [60, 90, 140], i);
        box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x);
        box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
      }
    return { after, b, change: { x: box.x0, y: box.y0, width: box.x1 - box.x0, height: box.y1 - box.y0 } };
  }

  it.each([[0, 103], [9 + 4, 130], [100, 60], [200, 166], [290, 30]])(
    'findet den Einstich bei %d Grad, %d mm',
    (angle, radius) => {
      const { after, b, change } = throwDart(before, angle, radius);
      const found = findTip(before, after, H, change)!;
      const p = apply(invert(H), found.tip.x, found.tip.y);
      expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeLessThan(2.5);
    }
  );

  it('hält einen blossen Schatten nicht für einen Dart', () => {
    const after = { ...before, data: new Uint8ClampedArray(before.data) };
    for (let y = 300; y < 700; y++)
      for (let x = 500; x < 530; x++)
        for (let k = 0; k < 3; k++) after.data[(y * 1100 + x) * 4 + k] *= 0.7;
    expect(findTip(before, after, H, { x: 500, y: 300, width: 30, height: 400 })).toBeNull();
  });

  it('folgt einem Spielzug: werfen, verrutschen, ziehen', () => {
    /** Wie nach einem leichten Absacken des Handys */
    const shift = (im: RgbaImage, dx: number, dy: number): RgbaImage => {
      const data = new Uint8ClampedArray(im.data.length);
      for (let y = 0; y < 1100; y++)
        for (let x = 0; x < 1100; x++) {
          const i = (Math.min(1099, Math.max(0, y - dy)) * 1100 + Math.min(1099, Math.max(0, x - dx))) * 4;
          data.set(im.data.subarray(i, i + 4), (y * 1100 + x) * 4);
        }
      return { data, width: 1100, height: 1100 };
    };
    const everywhere = { x: 0, y: 0, width: 1100, height: 1100 };
    const tracker = new ThrowTracker(before, H);
    const first = throwDart(before, 100, 60);
    expect(tracker.push(first.after, first.change).type).toBe('dart');

    const second = throwDart(first.after, 290, 130);
    const { x, y, width, height } = second.change;
    const event = tracker.push(shift(second.after, 4, -6), { x: x + 4, y: y - 6, width, height });
    if (event.type !== 'dart') throw new Error(event.type);
    const p = apply(invert(event.H), event.found.tip.x, event.found.tip.y);
    expect(Math.hypot(p.x - second.b.x, p.y - second.b.y)).toBeLessThan(2.5);

    // Nur ein Dart gezogen, dann der andere
    expect(tracker.push(shift(first.after, 4, -6), everywhere).type).toBe('nichts');
    expect(tracker.push(shift(before, 4, -6), everywhere).type).toBe('gezogen');
  });
});
