import { invoke } from '@tauri-apps/api/core';
import type { Via } from '../draw/ruler';
import type { LonLat } from '../geo/measure';
import { strings } from '../strings';

export type Travel = 'car' | 'bike' | 'foot';

/** An answer of the OSRM route service. */
export function parseRoute(answer: unknown): Via {
  const { code, routes } = answer as { code?: string; routes?: { distance?: unknown; duration?: unknown; geometry?: { coordinates?: unknown[] } }[] };
  const route = routes?.[0];
  const line = route?.geometry?.coordinates;
  const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (code !== 'Ok' || !route || !line || !number(route.distance) || !number(route.duration)) throw new Error(code ?? strings.noRoute);
  if (line.length < 2 || !line.every((p) => Array.isArray(p) && number(p[0]) && number(p[1]))) throw new Error(strings.noRoute);
  return { line: (line as LonLat[]).map(([lon, lat]) => [lon, lat]), distance: route.distance, duration: route.duration };
}

/** Goes through Rust, which sets the User-Agent and keeps to one request per second. */
export const findRoute = async (travel: Travel, points: LonLat[]): Promise<Via> =>
  parseRoute(JSON.parse(await invoke<string>('find_route', { travel, points })));
