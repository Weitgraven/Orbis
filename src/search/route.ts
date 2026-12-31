import { invoke } from '@tauri-apps/api/core';
import type { Via } from '../draw/ruler';
import type { LonLat } from '../geo/measure';
import { strings } from '../strings';

export type Travel = 'car' | 'bike' | 'foot';

interface Answer {
  error?: { message?: string } | string;
  features?: {
    geometry?: { coordinates?: unknown[] };
    properties?: { summary?: { distance?: unknown; duration?: unknown }; segments?: { steps?: { distance?: unknown; instruction?: unknown }[] }[] };
  }[];
}

/** A GeoJSON answer of the openrouteservice directions service. */
export function parseRoute(answer: unknown): Via {
  const { error, features } = answer as Answer;
  const line = features?.[0]?.geometry?.coordinates;
  const { summary, segments } = features?.[0]?.properties ?? {};
  const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const reason = typeof error === 'string' ? error : error?.message;
  if (!line || !number(summary?.distance) || !number(summary.duration)) throw new Error(reason ?? strings.noRoute);
  if (line.length < 2 || !line.every((p) => Array.isArray(p) && number(p[0]) && number(p[1]))) throw new Error(strings.noRoute);
  const steps = (segments ?? []).flatMap((segment) =>
    (segment.steps ?? []).flatMap((step) => (typeof step.instruction === 'string' && number(step.distance) ? [{ text: step.instruction, distance: step.distance }] : [])),
  );
  return { line: (line as LonLat[]).map(([lon, lat]) => [lon, lat]), distance: summary.distance, duration: summary.duration, steps };
}

/** What the Rust side refuses with, in words. */
function explain(error: unknown): Error {
  const code = String(error);
  if (code === 'no key') return new Error(strings.routeNeedsKey);
  if (code === '401' || code === '403') return new Error(strings.routeKeyRefused);
  if (code === '429') return new Error(strings.routeQuota);
  return new Error(code);
}

/** Goes through Rust, which adds the key from the keychain and keeps to the service's limits. */
export const findRoute = async (travel: Travel, points: LonLat[]): Promise<Via> => {
  const answer = await invoke<string>('find_route', { travel, points }).catch((error: unknown) => {
    throw explain(error);
  });
  return parseRoute(JSON.parse(answer));
};
