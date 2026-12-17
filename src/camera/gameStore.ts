import { Recording } from './recordings';
import { ZipWriter, encode } from './zip';

/**
 * Würfe auf der veröffentlichten Seite: sie liegen nur auf diesem Gerät, bis
 * man sie selbst teilt. Bilder und Angaben getrennt, damit eine Übersicht nicht
 * alle Bilder in den Speicher lädt.
 */
interface Stored {
  key: string;
  recording: Recording;
  shared: boolean;
}

const MAX_IMAGES = 150;
const keyOf = (r: Recording) => `${r.session}__${r.id}`;

let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('dart-wuerfe', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('angaben', { keyPath: 'key' });
      request.result.createObjectStore('bilder');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((err) => {
    opening = null;
    throw err;
  });
  return opening;
}

async function run<T>(
  mode: IDBTransactionMode,
  work: (infos: IDBObjectStore, images: IDBObjectStore) => IDBRequest<T> | void
): Promise<T> {
  const tx = (await open()).transaction(['angaben', 'bilder'], mode);
  return new Promise<T>((resolve, reject) => {
    const request = work(tx.objectStore('angaben'), tx.objectStore('bilder'));
    tx.oncomplete = () => resolve(request?.result as T);
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Speicher nicht verfügbar'));
  });
}

const all = () => run<Stored[]>('readonly', (infos) => infos.getAll());

export async function storedCount(): Promise<number> {
  return run<number>('readonly', (infos) => infos.count());
}

/** Ohne Bild werden nur die Angaben ersetzt. */
export async function storeRecording(recording: Recording, image?: Blob): Promise<void> {
  const data = await image?.arrayBuffer();
  const key = keyOf(recording);
  await run('readwrite', (infos, images) => {
    infos.put({ key, recording, shared: false } satisfies Stored);
    if (data) images.put(data, key);
  });
}

/** Vor einem neuen Spiel: schon Geteiltes und zu Altes entfernen. */
export async function tidy(): Promise<void> {
  const stored = await all();
  const open = stored.filter((s) => !s.shared);
  const old = open.slice(0, Math.max(0, open.length - MAX_IMAGES));
  const remove = [...stored.filter((s) => s.shared), ...old];
  await run('readwrite', (infos, images) => {
    for (const { key } of remove) {
      infos.delete(key);
      images.delete(key);
    }
  });
}

export async function packAll(): Promise<{ file: File; keys: string[] }> {
  const zip = new ZipWriter();
  const keys: string[] = [];
  for (const { key, recording } of await all()) {
    const image = await run<ArrayBuffer | undefined>('readonly', (_, images) => images.get(key));
    if (!image) continue;
    zip.add({ name: `${key}.json`, data: encode(JSON.stringify(recording)) });
    zip.add({ name: `${key}.jpg`, data: new Uint8Array(image) });
    keys.push(key);
  }
  const date = new Date().toISOString().slice(0, 10);
  return { file: new File([zip.finish()], `dart-wuerfe-${date}.zip`, { type: 'application/zip' }), keys };
}

export async function markShared(keys: string[]): Promise<void> {
  const chosen = new Set(keys);
  const stored = await all();
  await run('readwrite', (infos) => {
    for (const s of stored) if (chosen.has(s.key)) infos.put({ ...s, shared: true });
  });
}

export async function deleteAll(): Promise<void> {
  await run('readwrite', (infos, images) => {
    infos.clear();
    images.clear();
  });
}
