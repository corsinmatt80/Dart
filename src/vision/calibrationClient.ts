import { Calibration, RgbaImage } from './calibrate';
import type { CalibrationRequest, CalibrationResponse } from './calibration.worker';
import { Mat3, Point, multiply, normalize, scaling } from './homography';

/** Rechnet die Kalibrierung in einem Worker, damit das Kamerabild flüssig bleibt. */
export class CalibrationClient {
  private worker = new Worker(new URL('./calibration.worker.ts', import.meta.url), {
    type: 'module',
  });
  private nextId = 0;
  private pending = new Map<number, (result: Calibration | null) => void>();

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<CalibrationResponse>) => {
      this.pending.get(data.id)?.(data.result);
      this.pending.delete(data.id);
    };
    this.worker.onerror = () => {
      this.pending.forEach((resolve) => resolve(null));
      this.pending.clear();
    };
  }

  /**
   * `scale` ist der Verkleinerungsfaktor des Bildes gegenüber dem Video.
   * `start` und Ergebnis sind in Video-Pixeln, `up` ist die Richtung der 20.
   */
  async run(image: RgbaImage, scale: number, start?: Mat3, up?: Point): Promise<Calibration | null> {
    const id = this.nextId++;
    const request: CalibrationRequest = {
      id,
      image: { data: image.data, width: image.width, height: image.height },
      start: start && normalize(multiply(scaling(scale), start)),
      up,
    };
    const result = await new Promise<Calibration | null>((resolve) => {
      this.pending.set(id, resolve);
      this.worker.postMessage(request, [image.data.buffer]);
    });
    return result && { ...result, H: normalize(multiply(scaling(1 / scale), result.H)) };
  }

  dispose() {
    this.worker.terminate();
    this.pending.forEach((resolve) => resolve(null));
    this.pending.clear();
  }
}
