import { Calibration, RgbaImage, findBoard, refineCalibration } from './calibrate';
import { Mat3, Point } from './homography';

export interface CalibrationRequest {
  id: number;
  image: RgbaImage;
  /** Gesetzt: nur diese Lage verfeinern statt im ganzen Bild zu suchen. */
  start?: Mat3;
  /** Richtung der 20 im Bild, falls bekannt */
  up?: Point;
}
export interface CalibrationResponse {
  id: number;
  result: Calibration | null;
}

self.onmessage = ({ data }: MessageEvent<CalibrationRequest>) => {
  let result: Calibration | null = null;
  try {
    result = data.start ? refineCalibration(data.image, data.start) : findBoard(data.image, data.up);
  } catch (err) {
    console.error('Kalibrierung fehlgeschlagen:', err);
  }
  self.postMessage({ id: data.id, result } satisfies CalibrationResponse);
};
