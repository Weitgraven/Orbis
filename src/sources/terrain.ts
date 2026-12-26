import {
  CesiumTerrainProvider,
  Credit,
  Ellipsoid,
  Event,
  GeographicTilingScheme,
  HeightmapTerrainData,
  Math as CesiumMath,
  Rectangle,
  TerrainProvider,
  type Request,
  type TerrainData,
} from 'cesium';
import borderSamples from '../geo/border-offsets.json';
import { createBorderOffset, type BorderSample } from '../geo/borderOffset';
import { compositeGrid } from '../geo/composite';
import { worldHeightToEllipsoid } from '../geo/heights';
import { classifyRect, createRowMask } from '../geo/nlMask';
import { rasterizeMesh } from '../geo/rasterize';
import { dutchHeight, PDOK_DATA_LEVEL, terrainKind } from '../geo/terrainKind';
import { decodeTerrarium, geographicRect, mercatorPixel, type Rect } from '../geo/tiles';
import { strings } from '../strings';
import type { TerrainSource } from './types';

const PDOK_URL =
  'https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/digitaalterreinmodel/quantized-mesh';
const TERRARIUM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const CREDIT =
  '3D Basisvoorziening © Kadaster, CC BY 4.0 | Terrain Tiles by Mapzen: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">sources</a>';

const SIZE = 65;
const NL_MIN_LEVEL = 9; // below this the Netherlands is too small to see any relief
const NL_MAX_LEVEL = 15;
const WORLD_MAX_LEVEL = 14;
const BORDER_FADE_METRES = 500;

const cache = new Map<string, Promise<Uint8ClampedArray>>();
const borderOffset = createBorderOffset(borderSamples as BorderSample[], BORDER_FADE_METRES);

function terrariumTile(zoom: number, tx: number, ty: number) {
  const key = `${zoom}/${tx}/${ty}`;
  let tile = cache.get(key);
  if (!tile) {
    tile = fetch(`${TERRARIUM_URL}/${key}.png`).then(async (response) => {
      if (!response.ok) throw new Error(`terrarium ${response.status}`);
      const bitmap = await createImageBitmap(await response.blob(), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      });
      const canvas = new OffscreenCanvas(256, 256);
      const g = canvas.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(bitmap, 0, 0);
      bitmap.close();
      return g.getImageData(0, 0, 256, 256).data;
    });
    cache.set(key, tile);
    tile.catch(() => cache.delete(key));
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
  }
  return tile;
}

/** Ground height at one point from the open elevation data, in ellipsoidal metres. */
export async function openGroundHeight(lon: number, lat: number) {
  const rect = { west: lon, south: lat, east: lon + 1e-6, north: lat + 1e-6 };
  return (await worldSampler(rect, 13))(lon, lat);
}

/** A quantized-mesh tile (PDOK or Cesium ion, both ellipsoidal) on our grid. These are private Cesium fields: its public lookup is far too slow here. */
function meshGrid(data: TerrainData) {
  const mesh = data as unknown as {
    _uValues?: Uint16Array;
    _vValues?: Uint16Array;
    _heightValues?: Uint16Array;
    _indices?: Uint16Array | Uint32Array;
    _minimumHeight: number;
    _maximumHeight: number;
  };
  if (!mesh._uValues || !mesh._vValues || !mesh._heightValues || !mesh._indices) {
    throw new Error('unexpected Cesium terrain data layout');
  }
  return rasterizeMesh(
    {
      u: mesh._uValues,
      v: mesh._vValues,
      height: mesh._heightValues,
      indices: mesh._indices,
      min: mesh._minimumHeight,
      max: mesh._maximumHeight,
    },
    SIZE,
  );
}

/** The lowest height in a quantized-mesh tile. */
const meshMinimum = (data: TerrainData) => (data as unknown as { _minimumHeight: number })._minimumHeight;

/** Fetches every elevation tile under the rectangle and returns a height lookup in ellipsoidal metres. */
async function worldSampler(rect: Rect, level: number) {
  const zoom = Math.max(0, Math.min(WORLD_MAX_LEVEL, level - 1));
  const nw = mercatorPixel(rect.west, rect.north, zoom);
  const se = mercatorPixel(rect.east - 1e-9, rect.south + 1e-9, zoom);
  const tiles = new Map<string, Uint8ClampedArray>();
  const loads: Promise<void>[] = [];
  for (let tx = nw.tx; tx <= se.tx; tx++) {
    for (let ty = nw.ty; ty <= se.ty; ty++) {
      loads.push(terrariumTile(zoom, tx, ty).then((data) => void tiles.set(`${tx}/${ty}`, data)));
    }
  }
  await Promise.all(loads);
  const nearNl = level >= NL_MIN_LEVEL && rect.east > 3.3 && rect.west < 7.3 && rect.north > 50.7 && rect.south < 53.6;
  return (lon: number, lat: number) => {
    const p = mercatorPixel(lon, lat, zoom);
    const tx = Math.max(nw.tx, Math.min(se.tx, p.tx));
    const ty = Math.max(nw.ty, Math.min(se.ty, p.ty));
    const data = tiles.get(`${tx}/${ty}`)!;
    const k = (p.py * 256 + p.px) * 4;
    const height = worldHeightToEllipsoid(decodeTerrarium(data[k]!, data[k + 1]!, data[k + 2]!), lon, lat);
    // Near the Dutch border, lean towards the PDOK terrain so the two meet without a wall.
    return nearNl ? height + borderOffset(lon, lat) : height;
  };
}

/** Deep enough for PDOK to have heights. */
const SAMPLE_LEVEL = PDOK_DATA_LEVEL;

/** Ground heights (ellipsoidal metres) from the terrain on screen, loading each tile once. */
export async function groundHeights(provider: TerrainProvider, points: [number, number][], missing = 0): Promise<number[]> {
  const size = 180 / 2 ** SAMPLE_LEVEL;
  const tiles = new Map<string, number[]>();
  points.forEach(([lon, lat], i) => {
    const key = `${Math.floor((lon + 180) / size)}/${Math.floor((90 - lat) / size)}`;
    const list = tiles.get(key);
    if (list) list.push(i);
    else tiles.set(key, [i]);
  });
  const result = new Array<number>(points.length).fill(missing);
  const queue = [...tiles];
  const worker = async () => {
    for (let next = queue.pop(); next; next = queue.pop()) {
      const [key, indices] = next;
      const [x, y] = key.split('/').map(Number) as [number, number];
      const rect = geographicRect(x, y, SAMPLE_LEVEL);
      let data: TerrainData | undefined;
      for (let attempt = 0; attempt < 40 && !data; attempt++) {
        const request = provider.requestTileGeometry(x, y, SAMPLE_LEVEL);
        if (request) data = await request.catch(() => undefined);
        if (!data) await new Promise((r) => setTimeout(r, 250)); // the provider was busy
        if (request && !data) break;
      }
      if (!data) continue;
      const rectangle = Rectangle.fromDegrees(rect.west, rect.south, rect.east, rect.north);
      const isMesh = '_uValues' in data;
      const grid = isMesh ? meshGrid(data) : undefined;
      const step = (SIZE - 1) / (rect.east - rect.west);
      for (const i of indices) {
        const [lon, lat] = points[i]!;
        const height = grid
          ? grid[Math.round((rect.north - lat) * step) * SIZE + Math.round((lon - rect.west) * step)]
          : data.interpolateHeight(rectangle, CesiumMath.toRadians(lon), CesiumMath.toRadians(lat));
        if (height !== undefined && !Number.isNaN(height)) result[i] = height;
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return result;
}

/** Heights from a Cesium World Terrain tile; already ellipsoidal. */
function meshSampler(rect: Rect, data: TerrainData, fallback: (lon: number, lat: number) => number) {
  const grid = meshGrid(data);
  const step = (SIZE - 1) / (rect.east - rect.west);
  return (lon: number, lat: number) => {
    const h = grid[Math.round((rect.north - lat) * step) * SIZE + Math.round((lon - rect.west) * step)];
    return h === undefined || Number.isNaN(h) ? fallback(lon, lat) : h;
  };
}

/** PDOK terrain inside the Netherlands, open world elevation outside, stitched per vertex at the border. */
export const combinedTerrain = (ion?: CesiumTerrainProvider): TerrainSource => ({
  id: ion ? 'pdok-dtm+cesium-world' : 'pdok-dtm+terrarium',
  attribution: CREDIT,
  create: async (onError) => {
    const pdok = await CesiumTerrainProvider.fromUrl(PDOK_URL).catch(() => {
      onError(`${strings.terrainFailed} PDOK`);
      return undefined;
    });
    const tilingScheme = new GeographicTilingScheme();
    const levelZeroError = TerrainProvider.getEstimatedLevelZeroGeometricErrorForAHeightmap(
      Ellipsoid.WGS84,
      SIZE,
      tilingScheme.getNumberOfXTilesAtLevel(0),
    );

    const heightmap = (buffer: Float32Array, hasChildren: boolean) =>
      new HeightmapTerrainData({ buffer, width: SIZE, height: SIZE, childTileMask: hasChildren ? 15 : 0 });

    const request = (x: number, y: number, level: number, req?: Request): Promise<TerrainData> | undefined => {
      const rect = geographicRect(x, y, level);
      const kind = pdok ? terrainKind(rect, level) : 'outside';

      const fromIon = ion?.getTileDataAvailable(x, y, level) === true;
      if (kind === 'outside' && fromIon) return ion.requestTileGeometry(x, y, level, req);

      if (kind === 'outside') {
        // The low-level tiles that contain the Netherlands must keep refining towards PDOK.
        const nearNl = classifyRect(rect.west, rect.south, rect.east, rect.north) !== 'outside';
        const hasChildren = level < (nearNl ? NL_MAX_LEVEL : WORLD_MAX_LEVEL);
        return worldSampler(rect, level).then((world) =>
          heightmap(compositeGrid(rect, SIZE, () => false, () => undefined, world), hasChildren),
        );
      }

      const dutch = pdok!.requestTileGeometry(x, y, level, req);
      if (!dutch) return undefined; // throttled, Cesium asks again

      /** PDOK where it has heights, the world elevation in its gaps and beyond the border. */
      const filled = async (data: TerrainData | undefined) => {
        const worldTile = fromIon ? ion.requestTileGeometry(x, y, level) : undefined;
        const [open, cwt] = await Promise.all([worldSampler(rect, level), worldTile]);
        const world = cwt ? meshSampler(rect, cwt, open) : open;
        const nl = data && meshGrid(data);
        const step = (SIZE - 1) / (rect.east - rect.west);
        const own = (lon: number, lat: number) => dutchHeight(nl?.[Math.round((rect.north - lat) * step) * SIZE + Math.round((lon - rect.west) * step)]);
        return heightmap(compositeGrid(rect, SIZE, createRowMask(), own, world), level < NL_MAX_LEVEL);
      };

      // A tile without gaps is passed on as it is, with all its detail. Water is a gap.
      if (kind === 'inside') return dutch.then((data) => (dutchHeight(meshMinimum(data)) === undefined ? filled(data) : data));
      return dutch.catch(() => undefined).then(filled);
    };

    const errorEvent = new Event<TerrainProvider.ErrorEvent>();
    errorEvent.addEventListener(() => onError(`${strings.terrainFailed} PDOK / AWS`));

    return {
      tilingScheme,
      errorEvent,
      // Cesium ion's own credits come with its tiles.
      credit: new Credit(CREDIT, true),
      hasWaterMask: false,
      hasVertexNormals: false,
      availability: undefined,
      getLevelMaximumGeometricError: (level: number) => levelZeroError / 2 ** level,
      getTileDataAvailable: (_x: number, _y: number, level: number) => level <= NL_MAX_LEVEL,
      loadTileDataAvailability: () => undefined,
      requestTileGeometry: (x: number, y: number, level: number, req?: Request) =>
        request(x, y, level, req)?.catch((error: unknown) => {
          onError(`${strings.terrainFailed} PDOK / AWS`);
          throw error;
        }),
    } as TerrainProvider;
  },
});
