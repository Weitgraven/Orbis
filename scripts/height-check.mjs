// Compares the base of PDOK 3D buildings with the PDOK terrain under them.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { Cartesian3, Cartographic, Math as CesiumMath, Matrix4 } from 'cesium';
import { MeshoptDecoder } from 'meshoptimizer';
import { pdokHeight } from './elevation.mjs';

const TILESET = 'https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/gebouwen/3dtiles/tileset.json';
const PLACES = {
  Utrecht: [5.1214, 52.0907], Amsterdam: [4.8952, 52.3702], Rotterdam: [4.479, 51.9225], 'Den Haag': [4.3007, 52.0705],
  Groningen: [6.5665, 53.2194], Leeuwarden: [5.7999, 53.2012], Assen: [6.5625, 52.9925], Zwolle: [6.083, 52.5168],
  Enschede: [6.8937, 52.2215], Arnhem: [5.8987, 51.9851], Nijmegen: [5.8528, 51.8426], Apeldoorn: [5.9699, 52.2112],
  Lelystad: [5.4714, 52.5185], Haarlem: [4.6462, 52.3874], Middelburg: [3.61, 51.4988], Breda: [4.768, 51.5719],
  Eindhoven: [5.4697, 51.4416], Maastricht: [5.69, 50.851], Vaals: [6.018, 50.7707], 'Den Helder': [4.76, 52.956],
};

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const yUpToZUp = Matrix4.fromArray([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1]);

/** Finds the most detailed content at a position. */
async function findContent(tile, base, lon, lat, transform) {
  const [west, south, east, north] = tile.boundingVolume?.region ?? [-4, -2, 4, 2];
  if (lon < west || lon > east || lat < south || lat > north) return undefined;
  const here = tile.transform ? Matrix4.multiply(transform, Matrix4.fromArray(tile.transform), new Matrix4()) : transform;
  for (const child of tile.children ?? []) {
    const found = await findContent(child, base, lon, lat, here);
    if (found) return found;
  }
  if (!tile.content) return undefined;
  const url = new URL(tile.content.uri, base).href;
  if (!url.split('?')[0].endsWith('.json')) return { url, transform: here };
  return findContent((await (await fetch(url)).json()).root, url, lon, lat, here);
}

const root = (await (await fetch(TILESET)).json()).root;
const all = [];
for (const [place, [lon, lat]] of Object.entries(PLACES)) {
  const content = await findContent(root, TILESET, CesiumMath.toRadians(lon), CesiumMath.toRadians(lat), Matrix4.IDENTITY);
  if (!content) {
    console.log(place, 'no building tile');
    continue;
  }
  const document = await io.readBinary(new Uint8Array(await (await fetch(content.url)).arrayBuffer()));
  const lowest = new Map();
  for (const node of document.getRoot().listNodes()) {
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const positions = primitive.getAttribute('POSITION');
      const ids = primitive.getAttribute('_FEATURE_ID_0');
      const model = Matrix4.multiply(yUpToZUp, Matrix4.fromArray(node.getWorldMatrix()), new Matrix4());
      const matrix = Matrix4.multiply(content.transform, model, new Matrix4());
      for (let i = 0; i < positions.getCount(); i++) {
        const local = Cartesian3.fromArray(positions.getElement(i, []));
        const p = Cartographic.fromCartesian(Matrix4.multiplyByPoint(matrix, local, new Cartesian3()));
        const id = ids ? ids.getScalar(i) : 0;
        if (!lowest.has(id) || p.height < lowest.get(id).height) lowest.set(id, p);
      }
    }
  }
  const diffs = [];
  for (const p of [...lowest.values()].filter((_, i) => i % Math.ceil(lowest.size / 40) === 0)) {
    const ground = await pdokHeight(CesiumMath.toDegrees(p.longitude), CesiumMath.toDegrees(p.latitude));
    if (ground !== undefined && ground > 20) diffs.push(p.height - ground);
  }
  diffs.sort((a, b) => a - b);
  all.push(...diffs);
  const q = (f) => diffs[Math.floor(f * (diffs.length - 1))]?.toFixed(2);
  console.log(`${place}: n=${diffs.length} median ${q(0.5)} m, p10 ${q(0.1)}, p90 ${q(0.9)}`);
}
all.sort((a, b) => a - b);
const abs = all.map(Math.abs).sort((a, b) => a - b);
const at = (list, f) => list[Math.floor(f * (list.length - 1))].toFixed(2);
console.log(`ALL: n=${all.length} median ${at(all, 0.5)} m; absolute error median ${at(abs, 0.5)}, p95 ${at(abs, 0.95)}, max ${at(abs, 1)}`);
