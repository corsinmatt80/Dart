import { HitData } from '../games/types';
import type { BoardEvent } from '../vision/throwTracker';
import { Mat3, Point } from '../vision/homography';
import { Rect } from './frames';

/** Testaufnahmen liegen auf dem Mac in `training-data/` (siehe tools/recordingsPlugin.ts). */
export const RECORDINGS_URL = '/__aufnahmen';

export type Label =
  | {
      type: 'dart';
      /** Einstichpunkt in Pixeln des Ausschnitts; null, wenn er verdeckt ist */
      tip: Point | null;
      /** Das wirkliche Feld */
      hit: HitData;
      /** Feld, das sich aus Spitze und Kalibrierung ergibt */
      computed: HitData | null;
    }
  | { type: 'gezogen' }
  | { type: 'ungueltig' };

export interface Recording {
  session: string;
  id: string;
  time: string;
  kind: 'start' | 'aenderung' | 'manuell';
  /** Aufnahme davor, für den Vorher/Nachher-Vergleich */
  before: string | null;
  width: number;
  height: number;
  /** Board (mm) -> Pixel dieses Ausschnitts */
  H: Mat3;
  confidence: number;
  /** Veränderter Bereich in Pixeln des Ausschnitts */
  change: Rect | null;
  camera: string;
  videoSize: [number, number];
  label: Label | null;
  /** Beim Spielen entstanden: was die App daraus gemacht hat */
  game?: {
    event: BoardEvent['type'];
    tip: Point | null;
    hit: HitData | null;
    /** Im Spiel von Hand geändert */
    corrected: HitData | 'kein Dart' | null;
  };
}

function pad(n: number, length = 2) {
  return String(n).padStart(length, '0');
}

export function recordingId(n: number): string {
  return pad(n, 4);
}

export function newSession(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(RECORDINGS_URL + path, {
    ...init,
    // Schläft der Mac ein, hängt die Verbindung sonst endlos, statt es neu zu versuchen
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Server antwortet mit ${response.status}`);
  return response;
}

export function imageUrl(r: { session: string; id: string }): string {
  return `${RECORDINGS_URL}/${r.session}/${r.id}.jpg`;
}

export async function listRecordings(): Promise<Recording[]> {
  return (await request('')).json();
}

export async function saveRecording(recording: Recording, image?: Blob): Promise<void> {
  const path = `/${recording.session}/${recording.id}`;
  if (image) await request(`${path}.jpg`, { method: 'PUT', body: image });
  await request(`${path}.json`, { method: 'PUT', body: JSON.stringify(recording) });
}
