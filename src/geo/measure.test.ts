import { describe, expect, it } from 'vitest';
import { areaOf, bearing, circle, distance, formatAltitude, formatArea, formatLength, resolveUnits, along, length, climb, type LonLat } from './measure';

describe('distance on the ellipsoid', () => {
  it('matches known WGS84 distances', () => {
    expect(distance([0, 0], [1, 0])).toBeCloseTo(111_319.491, 2);
    expect(distance([0, 0], [0, 90])).toBeCloseTo(10_001_965.729, 2);
    // The example from the GeographicLib documentation: New York to London.
    expect(distance([-73.8, 40.6], [-0.5, 51.6])).toBeCloseTo(5_551_759.4, 0);
  });

  it('adds up the legs of a path', () => {
    expect(length([[0, 0], [1, 0], [2, 0]])).toBeCloseTo(2 * 111_319.491, 2);
    expect(length([[5, 52]])).toBe(0);
  });

  it('gives a compass bearing', () => {
    expect(bearing([0, 0], [1, 0])).toBeCloseTo(90, 6);
    expect(bearing([0, 0], [-1, 0])).toBeCloseTo(270, 6);
  });
});

describe('area on the ellipsoid', () => {
  const square: LonLat[] = [[0, 0], [1, 0], [1, 1], [0, 1]];

  it('matches known WGS84 areas, whichever way round it is drawn', () => {
    expect(areaOf(square) / 1e6).toBeCloseTo(12_308.778, 2);
    expect(areaOf([...square].reverse()) / 1e6).toBeCloseTo(12_308.778, 2);
    // One eighth of the whole surface of the ellipsoid.
    expect(areaOf([[0, 0], [90, 0], [0, 90]]) / 1e6).toBeCloseTo(510_065_621.724 / 8, 0);
  });

  it('is nothing for fewer than three corners', () => {
    expect(areaOf([[0, 0], [1, 0]])).toBe(0);
  });
});

describe('circle', () => {
  it('has every point at the radius from the centre', () => {
    const ring = circle([5, 52], 10_000, 36);
    expect(ring).toHaveLength(36);
    for (const point of ring) expect(distance([5, 52], point)).toBeCloseTo(10_000, 3);
  });
});

describe('along a path', () => {
  it('takes evenly spaced points including both ends and the corners', () => {
    const points = along([[0, 0], [1, 0], [1, 1]], 100);
    expect(points[0]!.at).toEqual([0, 0]);
    expect(points[points.length - 1]!.at[1]).toBeCloseTo(1, 9);
    expect(points[points.length - 1]!.metres).toBeCloseTo(length([[0, 0], [1, 0], [1, 1]]), 3);
    expect(points.some((p) => Math.abs(p.at[0] - 1) < 1e-9 && Math.abs(p.at[1]) < 1e-9)).toBe(true);
    expect(points.length).toBeGreaterThanOrEqual(100);
    expect(points.length).toBeLessThan(110);
    for (let i = 1; i < points.length; i++) expect(points[i]!.metres).toBeGreaterThan(points[i - 1]!.metres);
  });

  it('is empty without a leg', () => {
    expect(along([[5, 52]], 100)).toEqual([]);
  });
});

describe('climb', () => {
  it('adds up the rises and falls', () => {
    expect(climb([10, 30, 25, 40])).toEqual({ up: 35, down: 5, min: 10, max: 40 });
  });
});

describe('units', () => {
  it('writes lengths', () => {
    expect(formatLength(532.4, 'metric')).toBe('532 m');
    expect(formatLength(12_345, 'metric')).toBe('12.35 km');
    expect(formatLength(1_000, 'imperial')).toBe('3,281 ft');
    expect(formatLength(16_093.44, 'imperial')).toBe('10.00 mi');
    expect(formatLength(1_852, 'nautical')).toBe('1.00 NM');
  });

  it('never writes minus zero', () => {
    expect(formatAltitude(-0.3, 'metric')).toBe('0 m');
    expect(formatAltitude(-0.1, 'imperial')).toBe('0 ft');
    expect(formatLength(0, 'metric')).toBe('0 m');
  });

  it('writes areas', () => {
    expect(formatArea(850, 'metric')).toBe('850 m²');
    expect(formatArea(25_000, 'metric')).toBe('2.50 ha');
    expect(formatArea(12_308_778_361, 'metric')).toBe('12,308.78 km²');
    expect(formatArea(4_046.8564224 * 3, 'imperial')).toBe('3.00 acres');
    expect(formatArea(2_589_988.110336 * 2, 'imperial')).toBe('2.00 sq mi');
    expect(formatArea(1852 * 1852, 'nautical')).toBe('1.00 NM²');
  });
});

describe('the units setting', () => {
  it('follows the system for "system": imperial where that is the custom', () => {
    expect(resolveUnits('system', 'en-US')).toBe('imperial');
    expect(resolveUnits('system', 'nl-NL')).toBe('metric');
    expect(resolveUnits('system', 'en-GB')).toBe('metric');
    expect(resolveUnits('system', 'en')).toBe('metric');
  });

  it('otherwise takes what was chosen', () => {
    expect(resolveUnits('nautical', 'en-US')).toBe('nautical');
    expect(resolveUnits('metric', 'en-US')).toBe('metric');
  });

  it('writes the altitudes of the status bar', () => {
    expect(formatAltitude(1_312, 'metric')).toBe('1,312 m');
    expect(formatAltitude(60_000, 'metric')).toBe('60 km');
    expect(formatAltitude(1_312, 'imperial')).toBe('4,304 ft');
    expect(formatAltitude(60_000, 'imperial')).toBe('37 mi');
    expect(formatAltitude(60_000, 'nautical')).toBe('32 NM');
  });
});
