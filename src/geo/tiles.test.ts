import { describe, expect, it } from 'vitest';
import { decodeTerrarium, geographicRect, mercatorPixel, mercatorRange } from './tiles';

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

  it('covers a rectangle including its edges, also where they fall on a tile boundary', () => {
    // 7.91015625 east is where mercator column 2138 begins at zoom 12; this made a wall at Lauterbrunnen.
    const rect = { west: 7.822265625, south: 46.58203125, east: 7.91015625, north: 46.669921875 };
    const range = mercatorRange(rect, 12);
    for (const [lon, lat] of [[rect.west, rect.north], [rect.east, rect.south]] as const) {
      const p = mercatorPixel(lon, lat, 12);
      expect(p.tx).toBeGreaterThanOrEqual(range.nw.tx);
      expect(p.tx).toBeLessThanOrEqual(range.se.tx);
      expect(p.ty).toBeGreaterThanOrEqual(range.nw.ty);
      expect(p.ty).toBeLessThanOrEqual(range.se.ty);
    }
    expect(range.se.tx).toBe(2138);
    // At the edge of the world there is no next tile.
    expect(mercatorRange({ west: 90, south: 0, east: 180, north: 45 }, 2).se).toMatchObject({ tx: 3, px: 255 });
  });

  it('maps a position to a web mercator tile and pixel', () => {
    expect(mercatorPixel(0, 0, 1)).toEqual({ tx: 1, ty: 1, px: 0, py: 0 });
    expect(mercatorPixel(180, 89, 2)).toEqual({ tx: 3, ty: 0, px: 255, py: 0 });
  });
});
