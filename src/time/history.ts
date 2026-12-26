/** Which older imagery exists: PDOK's yearly photos and Esri's Wayback releases. */

export interface Step {
  /** ISO date that places the step on the time line. */
  date: string;
}

export interface Year extends Step {
  label: string;
  layer: string;
}

export interface Release extends Step {
  id: number;
  metadata: string;
}

/** One layer per year from PDOK's capabilities: high resolution where there is one, else 25 cm. */
export function pdokYears(capabilities: string): Year[] {
  const names = new Set([...capabilities.matchAll(/<ows:Identifier>(\d{4}_ortho(?:HR|25))<\/ows:Identifier>/g)].map((m) => m[1]!));
  const years = [...new Set([...names].map((n) => n.slice(0, 4)))].sort();
  return years.map((year) => ({ date: `${year}-12-31`, label: year, layer: names.has(`${year}_orthoHR`) ? `${year}_orthoHR` : `${year}_ortho25` }));
}

export function waybackReleases(config: Record<string, { itemTitle: string; metadataLayerUrl: string }>): Release[] {
  return Object.entries(config)
    .flatMap(([id, item]) => {
      const date = /(\d{4}-\d\d-\d\d)/.exec(item.itemTitle)?.[1];
      return date ? [{ date, id: Number(id), metadata: item.metadataLayerUrl }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface Tilemap {
  data?: number[];
  /** The release whose tile this one repeats. */
  select?: number[];
}

/** The releases that brought a new image for one tile, oldest first. */
export async function localReleases(releases: Release[], tilemap: (id: number) => Promise<Tilemap>): Promise<Release[]> {
  const found: Release[] = [];
  for (let i = releases.length - 1; i >= 0; i--) {
    const answer = await tilemap(releases[i]!.id);
    if (!answer.data?.[0]) continue;
    const holder = answer.select?.[0];
    const at = holder === undefined ? i : releases.findIndex((r) => r.id === holder);
    if (at >= 0) i = at;
    found.unshift(releases[i]!);
  }
  return found;
}

/** When the picture was taken, if the release's metadata says so for this spot. */
export async function captureDate(
  release: Release,
  lon: number,
  lat: number,
  zoom: number,
  getJson: (url: string) => Promise<unknown>,
): Promise<string | undefined> {
  // The metadata service has one layer per zoom level, the finest first.
  const layer = Math.max(0, Math.min(13, 23 - zoom));
  const query = new URLSearchParams({ f: 'json', geometry: `${lon},${lat}`, geometryType: 'esriGeometryPoint', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: 'SRC_DATE2', returnGeometry: 'false' });
  const answer = (await getJson(`${release.metadata}/${layer}/query?${query}`)) as { features?: { attributes: { SRC_DATE2?: number } }[] };
  const taken = answer.features?.[0]?.attributes.SRC_DATE2;
  return taken ? new Date(taken).toISOString().slice(0, 10) : undefined;
}

/** The latest step up to a date; before the first, the first. */
export function stepFor<T extends Step>(steps: T[], date: string): T | undefined {
  return [...steps].reverse().find((s) => s.date <= date) ?? steps[0];
}
