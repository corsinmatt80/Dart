import { describe, expect, it } from 'vitest';
import { parseRecording } from './importGames';
import { ZipWriter, encode, readZip } from './zip';

describe('Würfe teilen', () => {
  it('packt Dateien ein und wieder aus', async () => {
    const zip = new ZipWriter();
    const data = Uint8Array.from({ length: 5000 }, (_, i) => i * 7);
    zip.add({ name: 's__0001.jpg', data });
    zip.add({ name: 's__0001.json', data: encode('{"ä":1}') });
    const buffer = await zip.finish().arrayBuffer();
    const [jpg, json] = readZip(buffer);
    expect(jpg.name).toBe('s__0001.jpg');
    expect([...jpg.data]).toEqual([...data]);
    expect(new TextDecoder().decode(json.data)).toBe('{"ä":1}');

    new Uint8Array(buffer)[100] ^= 1;
    expect(() => readZip(buffer)).toThrow('beschädigt');
    expect(() => readZip(new ArrayBuffer(10))).toThrow('beschädigt');
  });

  it('übernimmt aus fremden Dateien nur gültige Angaben', () => {
    const H = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    const raw = { H, width: 10, height: 10, before: '../x', game: { event: 'dart', hit: { value: 99, multiplier: 3 } } };
    const parsed = parseRecording('s', '1', { ...raw, label: { type: 'dart' }, extra: 1 })!;
    expect(parsed.before).toBeNull();
    expect(parsed.label).toBeNull();
    expect(parsed.game).toEqual({ event: 'dart', tip: null, hit: null, corrected: null });
    expect(parseRecording('s', '1', { ...raw, H: [1, 2] })).toBeNull();
  });
});
