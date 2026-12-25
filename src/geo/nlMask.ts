import boundary from './nl-boundary.json';

export type RectClass = 'inside' | 'outside' | 'border';

/** Polygons as [outer ring, ...holes], rings as [lon, lat]. */
export const nlPolygons = boundary as [number, number][][][];

const rings = nlPolygons.flat();

/** Bounding boxes of runs of segments, so a rectangle only tests the piece of border near it. */
const chunks = rings.flatMap((ring) => {
  const out: { ring: [number, number][]; from: number; to: number; w: number; s: number; e: number; n: number }[] = [];
  for (let from = 0; from < ring.length; from += 32) {
    const to = Math.min(from + 32, ring.length);
    const points = [...ring.slice(from, to), ring[(from + ring.length - 1) % ring.length]!];
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    out.push({ ring, from, to, w: Math.min(...xs), s: Math.min(...ys), e: Math.max(...xs), n: Math.max(...ys) });
  }
  return out;
});

/** Even-odd rule over all rings, so holes (e.g. Baarle) count as outside. */
export function isInNetherlands(lon: number, lat: number): boolean {
  if (lon < 3.3 || lon > 7.3 || lat < 50.7 || lat > 53.6) return false;
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!;
      const [xj, yj] = ring[j]!;
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** Liang-Barsky: does the segment touch the rectangle? */
function segmentHitsRect(
  [x0, y0]: [number, number],
  [x1, y1]: [number, number],
  west: number,
  south: number,
  east: number,
  north: number,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let lo = 0;
  let hi = 1;
  for (const [p, q] of [
    [-dx, x0 - west],
    [dx, east - x0],
    [-dy, y0 - south],
    [dy, north - y0],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) lo = Math.max(lo, q / p);
    else hi = Math.min(hi, q / p);
  }
  return lo <= hi;
}

export function classifyRect(west: number, south: number, east: number, north: number): RectClass {
  if (east < 3.3 || west > 7.3 || north < 50.7 || south > 53.6) return 'outside';
  for (const chunk of chunks) {
    if (chunk.e < west || chunk.w > east || chunk.n < south || chunk.s > north) continue;
    const { ring } = chunk;
    for (let i = chunk.from; i < chunk.to; i++) {
      const j = (i + ring.length - 1) % ring.length;
      if (segmentHitsRect(ring[j]!, ring[i]!, west, south, east, north)) return 'border';
    }
  }
  return isInNetherlands((west + east) / 2, (south + north) / 2) ? 'inside' : 'outside';
}

/**
 * Same answer as isInNetherlands, much faster for grids: the border crossings of a latitude are
 * computed once and reused for every point on that row.
 */
export function createRowMask() {
  const rows = new Map<number, number[]>();
  return (lon: number, lat: number): boolean => {
    let crossings = rows.get(lat);
    if (!crossings) {
      crossings = [];
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i]!;
          const [xj, yj] = ring[j]!;
          if (yi > lat !== yj > lat) crossings.push(((xj - xi) * (lat - yi)) / (yj - yi) + xi);
        }
      }
      rows.set(lat, crossings);
    }
    let inside = false;
    for (const x of crossings) if (lon < x) inside = !inside;
    return inside;
  };
}
