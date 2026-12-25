import { describe, expect, it } from 'vitest';
import { decodeTerrarium, geographicRect, mercatorPixel } from './tiles';

describe('tiles', () => {
  it('decodes terrarium pixels', () => {
    expect(decodeTerrarium(128, 0, 0)).toBe(0);
    expect(decodeTerrarium(128, 10, 128)).toBe(10.5);
    expect(decodeTerrarium(127, 255, 0)).toBe(-1);
  });

  it('gives the rectangle of a geographic tile (y counted from the north, as in Cesium)', () => {
    expect(geographicRect(0, 0, 0)).toEqual({ west: -180, south: -90, east: 0, north: 90 });
    expect(geographicRect(1, 1, 1)).toEqual({ west: -90, south: -90, east: 0, north: 0 });
  });

  it('maps a position to a web mercator tile and pixel', () => {
    expect(mercatorPixel(0, 0, 1)).toEqual({ tx: 1, ty: 1, px: 0, py: 0 });
    expect(mercatorPixel(180, 89, 2)).toEqual({ tx: 3, ty: 0, px: 255, py: 0 });
  });
});
