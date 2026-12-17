import { RgbaImage } from '../vision/calibrate';
import { GrayImage } from '../vision/changeDetector';
import { dartZone } from '../vision/findTip';
import { Mat3, multiply, scaling, translation } from '../vision/homography';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Wiederverwendete Zeichenflächen; iOS gibt Canvas-Speicher nur zögerlich frei. */
const canvases = new Map<string, HTMLCanvasElement>();

function draw(key: string, video: HTMLVideoElement, rect: Rect, width: number, height: number) {
  let canvas = canvases.get(key);
  if (!canvas) canvases.set(key, (canvas = document.createElement('canvas')));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: key !== 'jpeg' })!;
  ctx.drawImage(video, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height);
  return { canvas, ctx };
}

/** Ganzes Kamerabild, verkleinert auf höchstens `maxSide` Pixel Kantenlänge. */
export function grabFrame(video: HTMLVideoElement, maxSide: number): { image: RgbaImage; scale: number } {
  const { videoWidth, videoHeight } = video;
  const scale = Math.min(1, maxSide / Math.max(videoWidth, videoHeight));
  const width = Math.round(videoWidth * scale);
  const height = Math.round(videoHeight * scale);
  const { ctx } = draw('frame', video, { x: 0, y: 0, width: videoWidth, height: videoHeight }, width, height);
  return { image: ctx.getImageData(0, 0, width, height), scale };
}

/** Kleines Graustufenbild eines Ausschnitts für die Bewegungserkennung. */
export function grabGray(video: HTMLVideoElement, rect: Rect, maxSide: number): GrayImage {
  const scale = maxSide / Math.max(rect.width, rect.height);
  const width = Math.round(rect.width * scale);
  const height = Math.round(rect.height * scale);
  const { data } = draw('gray', video, rect, width, height).ctx.getImageData(0, 0, width, height);
  const gray = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4)
    gray[i] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
  return { data: gray, width, height };
}

/** Maske für die Bewegungserkennung: wo im verkleinerten Bild Darts sein können. */
export function zoneMask(H: Mat3, rect: Rect, maxSide: number): Uint8Array {
  const scale = maxSide / Math.max(rect.width, rect.height);
  const width = Math.round(rect.width * scale);
  const height = Math.round(rect.height * scale);
  const inZone = dartZone(multiply(scaling(scale), multiply(translation(-rect.x, -rect.y), H)), width, height);
  return Uint8Array.from({ length: width * height }, (_, i) => (inZone(i % width, Math.floor(i / width)) ? 1 : 0));
}

/**
 * Längste Seite gespeicherter Bilder. Bei mehr Pixeln liefert Safari auf iOS
 * statt JPEG stillschweigend ein zehnmal so grosses PNG.
 */
const MAX_JPEG_SIDE = 2000;

/** Ausschnitt als JPEG; `scale` ist die Verkleinerung gegenüber dem Video. */
export async function grabJpeg(
  video: HTMLVideoElement,
  rect: Rect
): Promise<{ image: Blob; width: number; height: number; scale: number }> {
  const scale = Math.min(1, MAX_JPEG_SIDE / Math.max(rect.width, rect.height));
  const width = Math.round(rect.width * scale);
  const height = Math.round(rect.height * scale);
  const { canvas } = draw('jpeg', video, rect, width, height);
  return { image: await toJpeg(canvas), width, height, scale };
}

async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const image = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.93)
  );
  if (!image) throw new Error('Bild nicht speicherbar');
  return image;
}

/** Ausschnitt in derselben Grösse wie die gespeicherten Aufnahmen, als Pixel. */
export function grabCrop(
  video: HTMLVideoElement,
  rect: Rect
): { image: RgbaImage; scale: number; jpeg: () => Promise<Blob> } {
  const scale = Math.min(1, MAX_JPEG_SIDE / Math.max(rect.width, rect.height));
  const width = Math.round(rect.width * scale);
  const height = Math.round(rect.height * scale);
  const { canvas, ctx } = draw('crop', video, rect, width, height);
  // `jpeg` gleich aufrufen: die Zeichenfläche wird beim nächsten Bild wiederverwendet
  return { image: ctx.getImageData(0, 0, width, height), scale, jpeg: () => toJpeg(canvas) };
}

/** Gespeichertes Bild laden und seine Pixel lesen. */
export async function loadPixels(url: string): Promise<RgbaImage> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  canvas.width = canvas.height = 0; // gibt auf iOS den Speicher sofort frei
  return pixels;
}
