import { invoke, isTauri } from '@tauri-apps/api/core';
import { parseLocatieserver, parseNominatim, type Place } from './results';

const LOCATIESERVER = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/free';

export async function searchNetherlands(query: string): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, rows: '5', fl: 'weergavenaam,type,centroide_ll' });
  const response = await fetch(`${LOCATIESERVER}?${params}`);
  if (!response.ok) throw new Error(`${response.status}`);
  return parseLocatieserver(await response.json());
}

export interface Found {
  netherlands: Place[];
  world: Place[];
  /** Why one of the two could not be asked. */
  failed: string[];
}

/** Both searches at once; one failing does not lose the other. */
export async function searchPlaces(query: string, base: string): Promise<Found> {
  const results = await Promise.allSettled([searchNetherlands(query), searchWorld(query, base)]);
  const [netherlands = [], world = []] = results.map((r) => (r.status === 'fulfilled' ? r.value : []));
  return { netherlands, world, failed: results.flatMap((r) => (r.status === 'rejected' ? [String(r.reason)] : [])) };
}

/** Goes through Rust, which sets the User-Agent and keeps to one request per second. */
export async function searchWorld(query: string, base: string): Promise<Place[]> {
  if (!isTauri()) return [];
  return parseNominatim(JSON.parse(await invoke<string>('nominatim_search', { base, query })));
}
