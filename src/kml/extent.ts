import type { Feature, Geometry } from './model';
import { walk } from './tree';

/** Where to fly to see a feature and everything under it. */
export function extent(feature: Feature): { lon: number; lat: number; range: number } | undefined {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  const add = (lon: number, lat: number) => {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  };
  const shape = (g: Geometry) => {
    if (g.type === 'multi') return g.parts.forEach(shape);
    if (g.type === 'point') return add(g.position[0], g.position[1]);
    for (const [lon, lat] of g.type === 'polygon' ? g.outer : g.positions) add(lon, lat);
  };
  walk(feature, (f) => {
    if (f.geometry) shape(f.geometry);
    if (f.ground) {
      add(f.ground.west, f.ground.south);
      add(f.ground.east, f.ground.north);
    }
  });
  if (west === Infinity) return undefined;
  const lat = (south + north) / 2;
  const size = Math.max((east - west) * 111_320 * Math.cos((lat * Math.PI) / 180), (north - south) * 111_320);
  return { lon: (west + east) / 2, lat, range: Math.min(20_000_000, Math.max(1000, size * 2)) };
}
