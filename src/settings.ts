import type { UnitsSetting } from './geo/measure';

export interface Settings {
  /** Rendered pixels per screen point; capped at what the screen has. */
  sharpness: 1 | 1.5 | 2;
  worldImagery: 'eox' | 'esri';
  showPhotos: boolean;
  /** Place names and borders over the imagery. */
  showNames: boolean;
  showBuildings: boolean;
  showTerrain: boolean;
  nominatimUrl: string;
  units: UnitsSetting;
  /** Panels floating over the globe, a rail of icons with one panel, or the black and white design with the altitude dial. */
  layout: 'float' | 'rail' | 'max';
}

export const STORAGE_KEY = 'orbis.settings';

export const defaultSettings: Settings = {
  sharpness: 1,
  worldImagery: 'eox',
  showPhotos: true,
  showNames: true,
  showBuildings: true,
  showTerrain: true,
  nominatimUrl: 'https://nominatim.openstreetmap.org',
  units: 'metric',
  layout: 'float',
};

const valid: { [K in keyof Settings]: (value: unknown) => boolean } = {
  sharpness: (v) => v === 1 || v === 1.5 || v === 2,
  worldImagery: (v) => v === 'eox' || v === 'esri',
  showPhotos: (v) => typeof v === 'boolean',
  showNames: (v) => typeof v === 'boolean',
  showBuildings: (v) => typeof v === 'boolean',
  showTerrain: (v) => typeof v === 'boolean',
  nominatimUrl: (v) => typeof v === 'string' && v.startsWith('https://'),
  layout: (v) => v === 'float' || v === 'rail' || v === 'max',
  units: (v) => v === 'system' || v === 'metric' || v === 'imperial' || v === 'nautical',
};

export function parseSettings(text: string | null): Settings {
  let stored: Record<string, unknown> = {};
  try {
    stored = (JSON.parse(text ?? '{}') as Record<string, unknown>) ?? {};
  } catch {
    // Unreadable settings fall back to the defaults.
  }
  const result: Record<string, unknown> = { ...defaultSettings };
  for (const [key, check] of Object.entries(valid)) {
    if (check(stored[key])) result[key] = stored[key];
  }
  return result as unknown as Settings;
}

export const resolutionScaleFor = (sharpness: number, devicePixelRatio: number) =>
  Math.min(sharpness, devicePixelRatio) / devicePixelRatio;
