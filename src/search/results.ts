export interface Place {
  name: string;
  lat: number;
  lon: number;
  /** Camera distance in metres that shows the whole result. */
  range: number;
}

const RANGE_BY_TYPE: Record<string, number> = { adres: 250, pand: 250, postcode: 500, weg: 800, woonplaats: 8000, gemeente: 25000, provincie: 150000 };

/** A view that shows the whole of a line. */
export function around(line: [number, number][], name: string): Place {
  const lons = line.map((p) => p[0]);
  const lats = line.map((p) => p[1]);
  const lat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const lon = (Math.min(...lons) + Math.max(...lons)) / 2;
  const span = Math.max(Math.max(...lats) - Math.min(...lats), (Math.max(...lons) - Math.min(...lons)) * Math.cos((lat * Math.PI) / 180)) * 111_000;
  return { name, lat, lon, range: Math.max(400, span * 1.8) };
}

export function parseLocatieserver(body: unknown): Place[] {
  const docs = (body as { response?: { docs?: unknown } } | null)?.response?.docs;
  if (!Array.isArray(docs)) return [];
  return (docs as Record<string, string>[]).flatMap((doc) => {
    const point = /^POINT\(([-\d.]+) ([-\d.]+)\)$/.exec(doc.centroide_ll ?? '');
    if (!point || !doc.weergavenaam) return [];
    return [{ name: doc.weergavenaam, lon: Number(point[1]), lat: Number(point[2]), range: RANGE_BY_TYPE[doc.type ?? ''] ?? 2000 }];
  });
}

export function parseNominatim(body: unknown): Place[] {
  if (!Array.isArray(body)) return [];
  const places = (body as { display_name?: string; lat?: string; lon?: string; boundingbox?: string[] }[]).flatMap((hit) => {
    const lat = Number(hit.lat);
    const lon = Number(hit.lon);
    if (!hit.display_name || !Number.isFinite(lat) || !Number.isFinite(lon)) return [];
    const [south = lat, north = lat, west = lon, east = lon] = (hit.boundingbox ?? []).map(Number);
    const span = Math.max(north - south, (east - west) * Math.cos((lat * Math.PI) / 180)) * 111_000;
    return [{ name: hit.display_name, lat, lon, range: Math.max(400, span * 1.5) }];
  });
  return places.filter((place, i) => places.findIndex((other) => other.name === place.name) === i);
}
