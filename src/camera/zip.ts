/** Minimales ZIP ohne Kompression: JPEGs werden dadurch ohnehin nicht kleiner. */

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

type Bytes = Uint8Array<ArrayBuffer>;

export interface ZipEntry {
  name: string;
  data: Bytes;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;

/** Text als UTF-8 */
export function encode(text: string): Bytes {
  return new Uint8Array(new TextEncoder().encode(text));
}

function header(size: number, fields: [offset: number, bytes: 2 | 4, value: number][]): Bytes {
  const buffer = new ArrayBuffer(size);
  const view = new DataView(buffer);
  for (const [offset, bytes, value] of fields)
    if (bytes === 2) view.setUint16(offset, value, true);
    else view.setUint32(offset, value, true);
  return new Uint8Array(buffer);
}

/** Baut die Datei Stück für Stück auf, damit nie alle Bilder doppelt im Speicher liegen. */
export class ZipWriter {
  private parts: BlobPart[] = [];
  private central: BlobPart[] = [];
  private offset = 0;
  private centralSize = 0;
  private count = 0;

  add({ name, data }: ZipEntry) {
    const bytes = encode(name);
    const crc = crc32(data);
    // 1980-01-01 als Datum, Flag 0x800 = Namen in UTF-8
    this.parts.push(
      header(30, [
        [0, 4, LOCAL], [4, 2, 20], [6, 2, 0x800], [12, 2, 0x21], [14, 4, crc],
        [18, 4, data.length], [22, 4, data.length], [26, 2, bytes.length],
      ]),
      bytes,
      new Blob([data])
    );
    this.central.push(
      header(46, [
        [0, 4, CENTRAL], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [14, 2, 0x21], [16, 4, crc],
        [20, 4, data.length], [24, 4, data.length], [28, 2, bytes.length], [42, 4, this.offset],
      ]),
      bytes
    );
    this.offset += 30 + bytes.length + data.length;
    this.centralSize += 46 + bytes.length;
    this.count++;
  }

  finish(): Blob {
    const end = header(22, [
      [0, 4, END], [8, 2, this.count], [10, 2, this.count], [12, 4, this.centralSize], [16, 4, this.offset],
    ]);
    return new Blob([...this.parts, ...this.central, end], { type: 'application/zip' });
  }
}

/** Liest Dateien, die `ZipWriter` geschrieben hat; wirft bei allem anderen. */
export function readZip(buffer: ArrayBuffer): ZipEntry[] {
  const view = new DataView(buffer);
  const broken = () => new Error('Die Datei ist beschädigt oder keine Dart-Datei.');
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== END) end--;
  if (end < 0) throw broken();
  const entries: ZipEntry[] = [];
  let at = view.getUint32(end + 16, true);
  try {
    for (let i = view.getUint16(end + 10, true); i > 0; i--) {
      if (view.getUint32(at, true) !== CENTRAL || view.getUint16(at + 10, true) !== 0) throw broken();
      const size = view.getUint32(at + 24, true);
      const nameLength = view.getUint16(at + 28, true);
      const local = view.getUint32(at + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = new Uint8Array(buffer, start, size);
      if (crc32(data) !== view.getUint32(at + 16, true)) throw broken();
      entries.push({ name, data });
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
  } catch {
    throw broken();
  }
  return entries;
}
