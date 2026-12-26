/** Reads the lists of older imagery from the live services; each is asked for once. */
import { captureDate, localReleases, pdokYears, waybackReleases, type Release, type Tilemap, type Year } from './history';

const PDOK_CAPABILITIES = 'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0?request=GetCapabilities&service=wmts';
const WAYBACK_CONFIG = 'https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json';
const TILEMAP = 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tilemap';

async function get(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${new URL(url).host}`);
  return response;
}
const getJson = async (url: string) => (await get(url)).json() as Promise<unknown>;

/** Remembers a successful answer; a failed one is asked for again next time. */
function once<T>(load: () => Promise<T>) {
  let answer: Promise<T> | undefined;
  return () => {
    answer ??= load().catch((error: unknown) => {
      answer = undefined;
      throw error;
    });
    return answer;
  };
}

export const years = once<Year[]>(async () => pdokYears(await (await get(PDOK_CAPABILITIES)).text()));
export const releases = once<Release[]>(async () => waybackReleases((await getJson(WAYBACK_CONFIG)) as Parameters<typeof waybackReleases>[0]));

export interface Spot {
  lon: number;
  lat: number;
  zoom: number;
}

const tileOf = ({ lon, lat, zoom }: Spot) => {
  const n = 2 ** zoom;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  return `${zoom}/${y}/${x}`;
};

const nearby = new Map<string, Promise<Release[]>>();

/** The releases that changed the picture at a spot. */
export function releasesAt(spot: Spot): Promise<Release[]> {
  const tile = tileOf(spot);
  let found = nearby.get(tile);
  if (!found) {
    found = releases().then((all) => localReleases(all, (id) => getJson(`${TILEMAP}/${id}/${tile}`) as Promise<Tilemap>));
    nearby.set(tile, found);
    found.catch(() => nearby.delete(tile));
  }
  return found;
}

export const takenAt = (release: Release, spot: Spot) => captureDate(release, spot.lon, spot.lat, spot.zoom, getJson);
