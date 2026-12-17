import { RgbaImage } from './calibrate';
import { Box } from './findTip';
import { Mat3 } from './homography';
import { BoardEvent, ThrowTracker } from './throwTracker';

/** Ohne `change`: neues leeres Board. Sonst das nächste ruhige Bild. */
export type TrackerRequest = { image: RgbaImage; H: Mat3; change?: undefined } | { image: RgbaImage; change: Box; final: boolean };

let tracker: ThrowTracker | null = null;

self.onmessage = ({ data }: MessageEvent<TrackerRequest>) => {
  if (!data.change) {
    tracker = new ThrowTracker(data.image, data.H);
    return;
  }
  if (tracker) self.postMessage(tracker.push(data.image, data.change, data.final) satisfies BoardEvent);
};
