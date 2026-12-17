import { HitData, normalizeHit } from '../games/types';
import { Mat3, Point } from '../vision/homography';
import { Recording, listRecordings, saveRecording } from './recordings';
import { readZip } from './zip';

const NAME = /^(?:.*\/)?([\w-]{1,60})__([\w-]{1,60})\.(jpg|json)$/;
const EVENTS = ['dart', 'unklar', 'gezogen', 'nichts', 'verloren'] as const;

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const point = (v: unknown): Point | null =>
  isObject(v) && isNumber(v.x) && isNumber(v.y) ? { x: v.x, y: v.y } : null;
const hit = (v: unknown): HitData | null =>
  isObject(v) &&
  isNumber(v.value) &&
  (v.value === 0 || v.value === 25 || (Number.isInteger(v.value) && v.value >= 1 && v.value <= 20)) &&
  [1, 2, 3].includes(v.multiplier as number)
    ? normalizeHit({ value: v.value, multiplier: v.multiplier as number })
    : null;

/** Die Datei kommt von jemand anderem: nur übernehmen, was genau passt. */
export function parseRecording(session: string, id: string, raw: unknown): Recording | null {
  if (!isObject(raw)) return null;
  const { H, width, height, change: box, game } = raw;
  if (!Array.isArray(H) || H.length !== 9 || !H.every(isNumber) || !isNumber(width) || !isNumber(height))
    return null;
  const corner = point(box);
  const change =
    corner && isObject(box) && isNumber(box.width) && isNumber(box.height)
      ? { ...corner, width: box.width, height: box.height }
      : null;
  const event = isObject(game) ? EVENTS.find((e) => e === game.event) : undefined;
  return {
    session,
    id,
    time: String(raw.time ?? '').slice(0, 40),
    kind: raw.kind === 'start' ? 'start' : 'aenderung',
    before: typeof raw.before === 'string' && /^[\w-]{1,60}$/.test(raw.before) ? raw.before : null,
    width,
    height,
    H: H as Mat3,
    confidence: isNumber(raw.confidence) ? raw.confidence : 0,
    change,
    camera: String(raw.camera ?? '').slice(0, 100),
    videoSize:
      Array.isArray(raw.videoSize) && raw.videoSize.length === 2 && raw.videoSize.every(isNumber)
        ? (raw.videoSize as [number, number])
        : [width, height],
    label: null,
    game:
      event && isObject(game)
        ? {
            event,
            tip: point(game.tip),
            hit: hit(game.hit),
            corrected: game.corrected === 'kein Dart' ? 'kein Dart' : hit(game.corrected),
          }
        : undefined,
  };
}

/**
 * Geteilte Würfe auf dem Mac ablegen. Nimmt die ZIP-Datei oder, falls Safari
 * sie schon entpackt hat, die einzelnen Dateien daraus.
 */
export async function importGames(files: File[]): Promise<{ added: number; known: number }> {
  const found = new Map<string, { session: string; id: string; json?: Uint8Array<ArrayBuffer>; jpg?: Uint8Array<ArrayBuffer> }>();
  for (const file of files) {
    const buffer = await file.arrayBuffer();
    const entries = /\.zip$/i.test(file.name)
      ? readZip(buffer)
      : [{ name: file.name, data: new Uint8Array(buffer) }];
    for (const { name, data } of entries) {
      const match = NAME.exec(name);
      if (!match) continue;
      const [, session, id, extension] = match;
      const key = `${session}/${id}`;
      const item = found.get(key) ?? { session, id };
      item[extension as 'json' | 'jpg'] = data;
      found.set(key, item);
    }
  }
  // Nochmals geöffnet: schon geprüfte Würfe nicht überschreiben
  const known = new Set((await listRecordings()).map((r) => `${r.session}/${r.id}`));
  const result = { added: 0, known: 0 };
  for (const [key, { session, id, json, jpg }] of found) {
    if (!json || !jpg || jpg[0] !== 0xff || jpg[1] !== 0xd8) continue;
    if (known.has(key)) {
      result.known++;
      continue;
    }
    let raw: unknown = null;
    try {
      raw = JSON.parse(new TextDecoder().decode(json));
    } catch {
      continue;
    }
    const recording = parseRecording(session, id, raw);
    if (!recording) continue;
    await saveRecording(recording, new Blob([jpg], { type: 'image/jpeg' }));
    result.added++;
  }
  if (!result.added && !result.known) throw new Error('In der Datei sind keine Dart-Würfe.');
  return result;
}
