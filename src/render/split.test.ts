import { describe, expect, it } from 'vitest';
import type { Position } from '../kml/model';
import { splitPolygon } from './split';

const box = (west: number, south: number, east: number, north: number): Position[] => {
  const ring: Position[] = [];
  // A point every degree, so that the edges are as good as straight in degrees.
  for (let x = west; x < east; x++) ring.push([x, south, 0]);
  for (let y = south; y < north; y++) ring.push([east, y, 0]);
  for (let x = east; x > west; x--) ring.push([x, north, 0]);
  for (let y = north; y > south; y--) ring.push([west, y, 0]);
  return [...ring, ring[0]!];
};
const area = (ring: Position[]) => Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length]![1] - ring[(i + 1) % ring.length]![0] * y, 0)) / 2;
const filled = (parts: ReturnType<typeof splitPolygon>) => parts.reduce((sum, p) => sum + area(p.outer) - p.holes.reduce((s, h) => s + area(h), 0), 0);
const span = (ring: Position[], axis: 0 | 1) => Math.max(...ring.map((p) => p[axis])) - Math.min(...ring.map((p) => p[axis]));

describe('splitting large polygons', () => {
  it('leaves a small polygon as it is', () => {
    const outer = box(4, 51, 6, 53);
    expect(splitPolygon(outer, [], 60)).toEqual([{ outer, holes: [] }]);
  });

  it('cuts a large one into pieces that together cover the same', () => {
    const parts = splitPolygon(box(10, -89, 50, 89), [], 60);
    expect(parts).toHaveLength(3);
    for (const part of parts) expect(span(part.outer, 1)).toBeLessThanOrEqual(60);
    expect(filled(parts)).toBeCloseTo(40 * 178, 0);
  });

  it('cuts the holes along, and drops pieces that miss the polygon', () => {
    const parts = splitPolygon(box(0, 0, 120, 60), [box(40, 10, 80, 20)], 60);
    expect(filled(parts)).toBeCloseTo(120 * 60 - 40 * 10, 0);
  });

  it('takes the short way across the date line', () => {
    const outer: Position[] = [[150, 0, 0], [-130, 0, 0], [-130, 10, 0], [150, 10, 0], [150, 0, 0]];
    const parts = splitPolygon(outer, [], 60);
    expect(parts).toHaveLength(2);
    for (const part of parts) expect(span(part.outer, 0)).toBeLessThanOrEqual(60);
  });

  it('cuts a long edge where the great circle runs, not the straight line in degrees', () => {
    const outer: Position[] = [[0, 50, 0], [80, 50, 0], [40, 20, 0], [0, 50, 0]];
    const parts = splitPolygon(outer, [], 60);
    // The great circle from 0°E to 80°E at 50°N runs well north of 50°.
    const north = Math.max(...parts.flatMap((p) => p.outer.map((q) => q[1])));
    expect(north).toBeGreaterThan(56);
  });

  it('leaves a ring around a pole alone', () => {
    const outer: Position[] = [[0, 70, 0], [90, 70, 0], [180, 70, 0], [-90, 70, 0], [0, 70, 0]];
    expect(splitPolygon(outer, [], 60)).toEqual([{ outer, holes: [] }]);
  });
});
