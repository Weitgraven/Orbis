import { Credit, Math as CesiumMath, Rectangle, Resource, UrlTemplateImageryProvider, type Request, type TileProviderError } from 'cesium';
import { classifyRect, nlPolygons } from '../geo/nlMask';
import { clearNoData } from '../geo/noData';
import { strings } from '../strings';
import type { ImagerySource, ReportError } from './types';

const pdokUrl = (layer: string) => `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/${layer}/EPSG:3857/{z}/{x}/{y}.jpeg`;
/** The newest photos; older years are picked with the time slider. */
export const PDOK_CURRENT = 'Actueel_orthoHR';
const EOX_URL =
  'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg';

const PDOK_CREDIT = 'Luchtfoto © Beeldmateriaal.nl, CC BY 4.0';
const EOX_CREDIT =
  'EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)';

export function watch(provider: UrlTemplateImageryProvider, name: string, onError: ReportError) {
  // A dropped connection is normal; only report a tile that keeps failing.
  provider.errorEvent.addEventListener((error: TileProviderError) => {
    if (error.timesRetried < 3) error.retry = true;
    else onError(`${strings.imageryFailed} ${name}`);
  });
  return provider;
}

export const eoxImagery: ImagerySource = {
  id: 'eox-s2cloudless-2016',
  attribution: EOX_CREDIT,
  create: (onError) =>
    watch(
      new UrlTemplateImageryProvider({ url: EOX_URL, maximumLevel: 14, credit: new Credit(EOX_CREDIT, true) }),
      'EOX',
      onError,
    ),
};

/** Web mercator y in tile units. */
const mercatorY = (lat: number, n: number) =>
  ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;

/** Makes one side of the Dutch border transparent: everything outside it, or with `outside` what is inside. */
export function clipToNetherlands(image: CanvasImageSource, x: number, y: number, level: number, outside = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const n = 2 ** level;
  g.beginPath();
  // With the whole tile as an extra ring, even-odd keeps what the border leaves out.
  if (outside) g.rect(0, 0, 256, 256);
  for (const ring of nlPolygons.flat()) {
    ring.forEach(([lon, lat], i) => {
      const px = (((lon + 180) / 360) * n - x) * 256;
      const py = (mercatorY(lat, n) - y) * 256;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
    g.closePath();
  }
  g.clip('evenodd');
  g.drawImage(image, 0, 0, 256, 256);
  return canvas;
}

const ESRI_SERVICE = 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer';

/** Esri World Imagery through ArcGIS Location Platform, with the user's own key. */
export function esriImagery(key: string): ImagerySource {
  const token = encodeURIComponent(key);
  return {
    id: 'esri-world-imagery',
    attribution: 'Powered by Esri',
    create: async (onError) => {
      // Ask the service first: it names a bad key or used-up quota, a failing image does not.
      const info = (await (await fetch(`${ESRI_SERVICE}?f=json&token=${token}`)).json()) as {
        copyrightText?: string;
        error?: { code?: number };
      };
      if (info.error) {
        const code = info.error.code;
        throw new Error(code === 429 ? strings.quotaUsed : code === 403 || code === 498 || code === 499 ? strings.keyRejected : `${code}`);
      }
      const credit = `Powered by Esri | ${info.copyrightText ?? 'Esri, Vantor, Earthstar Geographics, and the GIS User Community'}`;
      return watch(
        new UrlTemplateImageryProvider({
          url: `${ESRI_SERVICE}/tile/{z}/{y}/{x}?token=${token}`,
          maximumLevel: 19,
          credit: new Credit(credit, true),
        }),
        'Esri',
        onError,
      );
    },
  };
}

const reader = document.createElement('canvas');
reader.width = reader.height = 256;
const readerContext = reader.getContext('2d', { willReadFrequently: true })!;

/** Lets the world imagery show through where PDOK has no photo. */
function removeNoData<T extends CanvasImageSource>(image: T, level: number): T | HTMLCanvasElement {
  readerContext.clearRect(0, 0, 256, 256);
  readerContext.drawImage(image, 0, 0, 256, 256);
  const pixels = readerContext.getImageData(0, 0, 256, 256);
  if (!clearNoData(pixels.data, 256, level)) return image;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  canvas.getContext('2d')!.putImageData(pixels, 0, 0);
  return canvas;
}

export const pdokImagery = (layer: string): ImagerySource => ({
  id: `pdok-luchtfoto-${layer}`,
  attribution: PDOK_CREDIT,
  create: (onError) => {
    const address = pdokUrl(layer);
    const provider = new UrlTemplateImageryProvider({
      url: address,
      maximumLevel: 21,
      rectangle: Rectangle.fromDegrees(3.3, 50.7, 7.3, 53.6),
      credit: new Credit(PDOK_CREDIT, true),
    });
    const blank = document.createElement('canvas');
    blank.width = blank.height = 256;

    provider.requestImage = (x: number, y: number, level: number, request?: Request) => {
      const r = provider.tilingScheme.tileXYToRectangle(x, y, level);
      const kind = classifyRect(
        CesiumMath.toDegrees(r.west),
        CesiumMath.toDegrees(r.south),
        CesiumMath.toDegrees(r.east),
        CesiumMath.toDegrees(r.north),
      );
      if (kind === 'outside') return Promise.resolve(blank);
      const url = address.replace('{z}', `${level}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
      // Plain <img>, not ImageBitmap: Cesium pre-flips bitmaps, which would break the canvas clip.
      const image = new Resource({ url, request }).fetchImage() as Promise<HTMLImageElement> | undefined;
      return image?.then((img) => {
        const photo = removeNoData(img, level);
        return kind === 'inside' ? photo : clipToNetherlands(photo, x, y, level);
      });
    };
    return watch(provider, 'PDOK', onError);
  },
});

const WAYBACK_URL = 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile';

/**
 * One release of Esri's World Imagery Wayback. Only offered to someone with an Esri key; the tile
 * service itself takes none, so none is sent.
 */
export const waybackImagery = (release: number): ImagerySource => ({
  id: `esri-wayback-${release}`,
  attribution: 'Powered by Esri',
  create: (onError) =>
    watch(
      new UrlTemplateImageryProvider({
        url: `${WAYBACK_URL}/${release}/{z}/{y}/{x}`,
        maximumLevel: 19,
        credit: new Credit('Powered by Esri | Esri World Imagery Wayback: Esri, Vantor, Earthstar Geographics, and the GIS User Community', true),
      }),
      'Esri Wayback',
      onError,
    ),
});
