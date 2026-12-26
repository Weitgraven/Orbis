import type { Geometry, Position } from '../kml/model';

export type Editable = Extract<Geometry, { type: 'point' | 'line' | 'polygon' }>;

export const isEditable = (g: Geometry | undefined): g is Editable => g?.type === 'point' || g?.type === 'line' || g?.type === 'polygon';

const isClosed = (ring: Position[]) => ring.length > 1 && ring[0]!.every((v, i) => v === ring[ring.length - 1]![i]);
const open = (ring: Position[]) => (isClosed(ring) ? ring.slice(0, -1) : ring);

/** The point lists of a shape; a polygon's outer ring comes first. Closing points are left out. */
export function rings(g: Editable): Position[][] {
  if (g.type === 'point') return [[g.position]];
  if (g.type === 'line') return [g.positions];
  return [g.outer, ...g.holes].map(open);
}

function withRing(g: Editable, ring: number, positions: Position[]): Editable {
  if (g.type === 'point') return { ...g, position: positions[0]! };
  if (g.type === 'line') return { ...g, positions };
  const closed = [...positions, positions[0]!];
  if (ring === 0) return { ...g, outer: closed };
  return { ...g, holes: g.holes.map((hole, i) => (i === ring - 1 ? closed : hole)) };
}

const between = (a: Position, b: Position): Position => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

export interface Handle {
  kind: 'vertex' | 'middle';
  ring: number;
  /** For a middle handle: the index the new point would get. */
  index: number;
  position: Position;
}

export function handles(g: Editable): Handle[] {
  return rings(g).flatMap((points, ring) => {
    const vertices: Handle[] = points.map((position, index) => ({ kind: 'vertex', ring, index, position }));
    const edges = g.type === 'polygon' ? points.length : points.length - 1;
    const middles: Handle[] = Array.from({ length: Math.max(0, edges) }, (_, i) => ({
      kind: 'middle',
      ring,
      index: i + 1,
      position: between(points[i]!, points[(i + 1) % points.length]!),
    }));
    return [...vertices, ...middles];
  });
}

export function moveVertex(g: Editable, ring: number, index: number, lon: number, lat: number): Editable {
  const points = rings(g)[ring]!;
  return withRing(g, ring, points.map((p, i): Position => (i === index ? [lon, lat, p[2]] : p)));
}

export function insertVertex(g: Editable, ring: number, index: number): Editable {
  const points = rings(g)[ring]!;
  const added = between(points[index - 1]!, points[index % points.length]!);
  return withRing(g, ring, [...points.slice(0, index), added, ...points.slice(index)]);
}

export function removeVertex(g: Editable, ring: number, index: number): Editable {
  const points = rings(g)[ring]!;
  if (g.type === 'point' || points.length <= (g.type === 'line' ? 2 : 3)) return g;
  return withRing(g, ring, points.filter((_, i) => i !== index));
}

interface Box {
  north: number;
  south: number;
  east: number;
  west: number;
}

const centre = (box: Box) => {
  const lon = (box.east + box.west) / 2;
  const lat = (box.north + box.south) / 2;
  return { lon, lat, squeeze: Math.cos((lat * Math.PI) / 180) };
};

const turn = (x: number, y: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as const;
};

/** Where the upper right corner of the (rotated, anticlockwise) image lies. */
export function overlayCorner(box: Box, rotation: number): [number, number] {
  const { lon, lat, squeeze } = centre(box);
  const [x, y] = turn(((box.east - box.west) / 2) * squeeze, (box.north - box.south) / 2, rotation);
  return [lon + x / squeeze, lat + y];
}

/** The box around the same centre whose corner lies at `corner`. */
export function resizeOverlay(box: Box, rotation: number, corner: [number, number]): Box {
  const { lon, lat, squeeze } = centre(box);
  const [x, y] = turn((corner[0] - lon) * squeeze, corner[1] - lat, -rotation);
  const halfWidth = Math.max(1e-6, Math.abs(x)) / squeeze;
  const halfHeight = Math.max(1e-6, Math.abs(y));
  return { north: lat + halfHeight, south: lat - halfHeight, east: lon + halfWidth, west: lon - halfWidth };
}
