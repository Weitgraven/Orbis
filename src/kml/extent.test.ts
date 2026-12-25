import { describe, expect, it } from 'vitest';
import { extent } from './extent';
import type { Feature } from './model';

const point = (lon: number, lat: number) =>
  ({ children: [], geometry: { type: 'point', position: [lon, lat, 0], altitudeMode: 'clampToGround', extrude: false } }) as unknown as Feature;

describe('extent', () => {
  it('centres on everything below a folder and backs off far enough', () => {
    const place = extent({ children: [point(4, 52), point(6, 52)] } as unknown as Feature)!;
    expect([place.lon, place.lat]).toEqual([5, 52]);
    expect(place.range).toBeGreaterThan(130_000);
    expect(place.range).toBeLessThan(500_000);
  });
  it('keeps a distance from a single point', () => expect(extent(point(5, 52))!.range).toBe(1000));
  it('is undefined without any position', () => expect(extent({ children: [] } as unknown as Feature)).toBeUndefined());
});
