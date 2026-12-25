import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { readKmlFile } from './archive';

const kml = '<kml><Document/></kml>';

describe('readKmlFile', () => {
  it('reads plain KML, also with a byte order mark', () => {
    expect(readKmlFile(strToU8('\uFEFF' + kml)).text).toBe(kml);
  });
  it('prefers doc.kml in a KMZ and keeps the other files', () => {
    const file = readKmlFile(zipSync({ 'other.kml': strToU8('<kml/>'), 'doc.kml': strToU8(kml), 'files/pin.png': new Uint8Array([1, 2]) }));
    expect(file.text).toBe(kml);
    expect(file.files.get('files/pin.png')).toEqual(new Uint8Array([1, 2]));
  });
  it('drops entries that try to leave the archive', () => {
    const file = readKmlFile(zipSync({ 'doc.kml': strToU8(kml), '../evil.png': new Uint8Array([1]), '/abs.png': new Uint8Array([1]) }));
    expect([...file.files.keys()]).toEqual([]);
  });
  it('refuses a zip bomb', () => {
    const bomb = zipSync({ 'doc.kml': strToU8(kml), 'big.bin': new Uint8Array(2_000_000) });
    expect(() => readKmlFile(bomb, { total: 1_000_000, entry: 1_000_000, entries: 10 })).toThrow(/large/);
  });
  it('refuses a KMZ without KML', () => {
    expect(() => readKmlFile(zipSync({ 'a.txt': new Uint8Array([1]) }))).toThrow(/KML/);
  });
});
