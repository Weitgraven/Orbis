import { Credit, Math as CesiumMath, Rectangle, Resource, UrlTemplateImageryProvider, type Request, type TileProviderError } from 'cesium';
import { classifyRect, nlPolygons } from '../geo/nlMask';
import { strings } from '../strings';
import type { ImagerySource, ReportError } from './types';

const PDOK_URL =
  'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/{z}/{x}/{y}.jpeg';
const EOX_URL =
  'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg';

const PDOK_CREDIT = 'Luchtfoto © Beeldmateriaal.nl, CC BY 4.0';
const EOX_CREDIT =
  'EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016)';

function watch(provider: UrlTemplateImageryProvider, name: string, onError: ReportError) {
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

/** Makes everything outside the Dutch border transparent, so the world layer shows through. */
function clipToNetherlands(image: CanvasImageSource, x: number, y: number, level: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const n = 2 ** level;
  g.beginPath();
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

export const pdokImagery: ImagerySource = {
  id: 'pdok-luchtfoto',
  attribution: PDOK_CREDIT,
  create: (onError) => {
    const provider = new UrlTemplateImageryProvider({
      url: PDOK_URL,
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
      const url = PDOK_URL.replace('{z}', `${level}`).replace('{x}', `${x}`).replace('{y}', `${y}`);
      // Plain <img>, not ImageBitmap: Cesium pre-flips bitmaps, which would break the canvas clip.
      const image = new Resource({ url, request }).fetchImage() as Promise<HTMLImageElement> | undefined;
      if (!image || kind === 'inside') return image;
      return image.then((img) => clipToNetherlands(img, x, y, level));
    };
    return watch(provider, 'PDOK', onError);
  },
};
