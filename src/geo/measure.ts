/** Distances and areas on the WGS84 ellipsoid (Karney's geodesics), and how to write them. */
import geographiclib from 'geographiclib-geodesic';

export type LonLat = [number, number];
export type Units = 'metric' | 'imperial' | 'nautical';
export type UnitsSetting = Units | 'system';

/** "System default" means miles and feet where the system's region uses them for distances. */
export const resolveUnits = (setting: UnitsSetting, locale: string): Units =>
  setting !== 'system' ? setting : /-(US|LR|MM)\b/.test(locale) ? 'imperial' : 'metric';

const geodesic = geographiclib.Geodesic.WGS84;

const inverse = (a: LonLat, b: LonLat) => geodesic.Inverse(a[1], a[0], b[1], b[0]);

export const distance = (a: LonLat, b: LonLat): number => inverse(a, b).s12;

/** Compass direction from a towards b, 0 to 360 degrees. */
export const bearing = (a: LonLat, b: LonLat): number => (inverse(a, b).azi1 + 360) % 360;

export const length = (points: LonLat[]): number => points.slice(1).reduce((sum, p, i) => sum + distance(points[i]!, p), 0);

export function areaOf(corners: LonLat[]): number {
  if (corners.length < 3) return 0;
  const polygon = geodesic.Polygon(false);
  for (const [lon, lat] of corners) polygon.AddPoint(lat, lon);
  return Math.abs(polygon.Compute(false, true).area);
}

function toward(from: LonLat, azimuth: number, metres: number): LonLat {
  const { lat2, lon2 } = geodesic.Direct(from[1], from[0], azimuth, metres);
  return [lon2, lat2];
}

/** Points at one distance from the centre, in order. */
export const circle = (centre: LonLat, radius: number, count: number): LonLat[] =>
  Array.from({ length: count }, (_, i) => toward(centre, (i * 360) / count, radius));

export interface Station {
  at: LonLat;
  /** Metres from the start of the path. */
  metres: number;
}

/** About `count` evenly spaced points along a path, keeping its corners. */
export function along(points: LonLat[], count: number): Station[] {
  const total = length(points);
  if (!total) return [];
  const step = total / Math.max(1, count - 1);
  const stations: Station[] = [{ at: points[0]!, metres: 0 }];
  let start = 0;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!;
    const { s12, azi1 } = inverse(from, points[i]!);
    if (!s12) continue;
    const parts = Math.max(1, Math.ceil(s12 / step - 1e-6));
    for (let k = 1; k < parts; k++) stations.push({ at: toward(from, azi1, (s12 * k) / parts), metres: start + (s12 * k) / parts });
    start += s12;
    stations.push({ at: points[i]!, metres: start });
  }
  return stations;
}

/** Total rise and fall, lowest and highest, of a row of heights. */
export function climb(heights: number[]) {
  let up = 0;
  let down = 0;
  for (let i = 1; i < heights.length; i++) {
    const step = heights[i]! - heights[i - 1]!;
    if (step > 0) up += step;
    else down -= step;
  }
  return { up, down, min: Math.min(...heights), max: Math.max(...heights) };
}

const two = (value: number) => value.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Adding 0 turns -0 into 0.
const whole = (value: number) => (Math.round(value) + 0).toLocaleString('en');

export function formatLength(metres: number, units: Units): string {
  if (units === 'nautical') return `${two(metres / 1852)} NM`;
  if (units === 'imperial') return metres < 1609.344 ? `${whole(metres / 0.3048)} ft` : `${two(metres / 1609.344)} mi`;
  return metres < 1000 ? `${whole(metres)} m` : `${two(metres / 1000)} km`;
}

/** A height or a rise: always in the small unit. */
export const formatHeight = (metres: number, units: Units): string =>
  units === 'metric' ? `${whole(metres)} m` : `${whole(metres / 0.3048)} ft`;

/** An altitude for the status bar: whole large units from 10 km up. */
export function formatAltitude(metres: number, units: Units): string {
  if (Math.abs(metres) < 10_000) return formatHeight(metres, units);
  const [size, name] = units === 'metric' ? [1000, 'km'] : units === 'imperial' ? [1609.344, 'mi'] : [1852, 'NM'];
  return `${whole(metres / size)} ${name}`;
}

export function formatArea(squareMetres: number, units: Units): string {
  if (units === 'nautical') return `${two(squareMetres / 1852 ** 2)} NM²`;
  if (units === 'imperial') {
    const squareMile = 1609.344 ** 2;
    return squareMetres < squareMile ? `${two(squareMetres / 4046.8564224)} acres` : `${two(squareMetres / squareMile)} sq mi`;
  }
  if (squareMetres < 10_000) return `${whole(squareMetres)} m²`;
  return squareMetres < 1_000_000 ? `${two(squareMetres / 10_000)} ha` : `${two(squareMetres / 1_000_000)} km²`;
}
