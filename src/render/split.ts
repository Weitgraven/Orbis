/**
 * Cuts the fill of a very large draped polygon into pieces. Cesium flattens a polygon onto one
 * plane to triangulate it, which breaks down far from the middle: the fill gets holes.
 */
import { Cartographic, EllipsoidGeodesic, Math as CesiumMath } from '@cesium/engine';
import type { Position } from '../kml/model';

interface Part {
  outer: Position[];
  holes: Position[][];
}

/** Longer edges get extra points along the great circle before they are cut. */
const STEP_DEGREES = 5;

/** Longitudes that run on past 180° instead of jumping to -180°. */
function unwrap(ring: Position[], start = ring[0]![0]): Position[] {
  let before = start;
  return ring.map(([lon, lat, alt]) => {
    before = lon + 360 * Math.round((before - lon) / 360);
    return [before, lat, alt];
  });
}

function follow(ring: Position[]): Position[] {
  return ring.flatMap((from, i): Position[] => {
    const to = ring[(i + 1) % ring.length]!;
    const steps = Math.ceil(Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) / STEP_DEGREES);
    if (steps < 2) return [from];
    const geodesic = new EllipsoidGeodesic(Cartographic.fromDegrees(from[0], from[1]), Cartographic.fromDegrees(to[0], to[1]));
    const between = Array.from({ length: steps - 1 }, (_, k): Position => {
      const at = geodesic.interpolateUsingFraction((k + 1) / steps);
      return [CesiumMath.toDegrees(at.longitude), CesiumMath.toDegrees(at.latitude), 0];
    });
    return [from, ...unwrap(between, from[0])];
  });
}

/** The part of a ring on one side of a straight line (Sutherland-Hodgman). */
function side(ring: Position[], axis: 0 | 1, limit: number, keep: 1 | -1): Position[] {
  const inside = (p: Position) => (p[axis] - limit) * keep >= 0;
  const result: Position[] = [];
  ring.forEach((point, i) => {
    const before = ring[(i + ring.length - 1) % ring.length]!;
    if (inside(point) !== inside(before)) {
      const u = (limit - before[axis]) / (point[axis] - before[axis]);
      const at: Position = [before[0] + (point[0] - before[0]) * u, before[1] + (point[1] - before[1]) * u, 0];
      at[axis] = limit;
      result.push(at);
    }
    if (inside(point)) result.push(point);
  });
  return result;
}

/** Without points that follow each other on the same spot; Cesium cannot use those. */
const tidy = (ring: Position[]) => ring.filter((p, i) => p[0] !== ring[(i + 1) % ring.length]![0] || p[1] !== ring[(i + 1) % ring.length]![1]);

const inCell = (ring: Position[], west: number, south: number, size: number) =>
  tidy(side(side(side(side(ring, 0, west, 1), 0, west + size, -1), 1, south, 1), 1, south + size, -1));

/** A piece with no surface lies only along the edge of its cell. */
const empty = (ring: Position[]) => ring.length < 3 || ring.every((p) => p[0] === ring[0]![0]) || ring.every((p) => p[1] === ring[0]![1]);

function bounds(ring: Position[]) {
  const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };
  for (const [lon, lat] of ring) {
    box.west = Math.min(box.west, lon);
    box.south = Math.min(box.south, lat);
    box.east = Math.max(box.east, lon);
    box.north = Math.max(box.north, lat);
  }
  return box;
}

export function splitPolygon(outer: Position[], holes: Position[][], size: number): Part[] {
  const whole = [{ outer, holes }];
  if (outer.length < 3) return whole;
  const ring = unwrap(outer);
  // A ring that does not come back to where it began goes round a pole; cutting in degrees cannot do that.
  if (Math.abs(unwrap([ring[0]!], ring.at(-1)![0])[0]![0] - ring[0]![0]) > 1) return whole;
  const flat = bounds(ring);
  if (flat.east - flat.west <= size && flat.north - flat.south <= size) return whole;
  const dense = follow(ring);
  const inner = holes.map((hole) => follow(unwrap(hole, (flat.west + flat.east) / 2)));
  const { west, south, east, north } = bounds(dense);
  const parts: Part[] = [];
  for (let x = west; x < east; x += size) {
    for (let y = south; y < north; y += size) {
      const cut = inCell(dense, x, y, size);
      if (empty(cut)) continue;
      parts.push({ outer: cut, holes: inner.map((h) => inCell(h, x, y, size)).filter((h) => !empty(h)) });
    }
  }
  return parts;
}
