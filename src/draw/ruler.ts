/** What the ruler holds and measures, apart from how it is drawn. */
import { areaOf, bearing, circle, distance, length, type LonLat } from '../geo/measure';

export type RulerTool = 'line' | 'path' | 'polygon' | 'circle' | 'route';

/** The way along the roads that a router found through the points of a route. */
export interface Via {
  line: LonLat[];
  /** Metres. */
  distance: number;
  /** Seconds. */
  duration: number;
  /** The directions, one line for each turn. */
  steps?: { text: string; distance: number }[];
}

export interface Ruler {
  tool: RulerTool;
  points: LonLat[];
  done: boolean;
  /** Only a route has one; new points drop it until the router has answered again. */
  via?: Via;
}

/** A line and a circle are fixed by two points; the others end when the user says so. */
const twoPoint = (tool: RulerTool) => tool === 'line' || tool === 'circle';
const CIRCLE_POINTS = 90;

export const newRuler = (tool: RulerTool): Ruler => ({ tool, points: [], done: false });

const same = (a: LonLat, b: LonLat) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-7;

export function addPoint(ruler: Ruler, at: LonLat): Ruler {
  // A double click also arrives as two clicks on the same spot.
  const last = ruler.points[ruler.points.length - 1];
  if (last && same(last, at)) return ruler;
  const points = ruler.done ? [at] : [...ruler.points, at];
  return { tool: ruler.tool, points, done: twoPoint(ruler.tool) && points.length === 2 };
}

export function finishRuler(ruler: Ruler): Ruler {
  const { points } = ruler;
  const enough = points.length >= (ruler.tool === 'polygon' ? 3 : 2);
  return enough ? { ...ruler, done: true } : ruler;
}

export const removeLastPoint = (ruler: Ruler): Ruler => ({ tool: ruler.tool, points: ruler.points.slice(0, -1), done: false });

/** The points to show and measure: while drawing, the pointer counts as the next one. */
export const shownPoints = (ruler: Ruler, pointer?: LonLat): LonLat[] =>
  // A route does not follow the pointer: asking the router on every movement is not allowed.
  !ruler.done && ruler.tool !== 'route' && pointer && ruler.points.length ? [...ruler.points, pointer] : ruler.points;

export interface Results {
  length?: number;
  bearing?: number;
  perimeter?: number;
  area?: number;
  radius?: number;
  duration?: number;
}

export function results(tool: RulerTool, points: LonLat[], via?: Via): Results {
  if (tool === 'route') return via ? { length: via.distance, duration: via.duration } : {};
  const [first, second] = points;
  if (!first || !second) return {};
  if (tool === 'line') return { length: distance(first, second), bearing: bearing(first, second) };
  if (tool === 'path') return { length: length(points) };
  if (tool === 'polygon') return { perimeter: length([...points, first]), area: areaOf(points) };
  const radius = distance(first, second);
  const ring = circle(first, radius, 360);
  return { radius, perimeter: length([...ring, ring[0]!]), area: areaOf(ring) };
}

/** The line to draw on the globe. */
export function outline(tool: RulerTool, points: LonLat[], via?: Via): LonLat[] {
  if (tool === 'route' && via) return via.line;
  const [first, second] = points;
  if (!first || !second) return [];
  if (tool === 'circle') {
    const ring = circle(first, distance(first, second), CIRCLE_POINTS);
    return [...ring, ring[0]!];
  }
  return tool === 'polygon' && points.length > 2 ? [...points, first] : points;
}
