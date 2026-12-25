// Reads the two elevation sources outside the app, for checks.
import { inflateSync } from 'node:zlib';
import { meanSeaLevel } from 'egm96-universal';

const PDOK = 'https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/digitaalterreinmodel/quantized-mesh';
const cache = new Map();
const cached = (key, load) => cache.get(key) ?? cache.set(key, load()).get(key);

const zigzag = (v) => (v >> 1) ^ -(v & 1);

async function loadMesh(z, x, y) {
  const response = await fetch(`${PDOK}/${z}/${x}/${y}.terrain?v=1.1.0`);
  if (!response.ok) return undefined;
  const b = Buffer.from(await response.arrayBuffer());
  if (b.length < 92) return undefined; // some tiles without data come back empty
  const [min, max] = [b.readFloatLE(24), b.readFloatLE(28)];
  const n = b.readUInt32LE(88);
  const read = (k) => {
    let value = 0;
    return Array.from({ length: n }, (_, i) => (value += zigzag(b.readUInt16LE(92 + 2 * (k * n + i)))));
  };
  const u = read(0);
  const v = read(1);
  const h = read(2).map((q) => min + (q / 32767) * (max - min));
  let at = 92 + 6 * n;
  const wide = n > 65536;
  if (wide) at = Math.ceil(at / 4) * 4;
  const triangles = b.readUInt32LE(at);
  at += 4;
  let highest = 0;
  const indices = Array.from({ length: triangles * 3 }, (_, i) => {
    const code = wide ? b.readUInt32LE(at + 4 * i) : b.readUInt16LE(at + 2 * i);
    const index = wide ? (highest - code) >>> 0 : (highest - code) & 0xffff; // the format relies on integer wrap-around
    if (code === 0) highest++;
    return index;
  });
  return { u, v, h, indices };
}

/** PDOK DTM height (ellipsoidal) at zoom 15, or undefined. */
export async function pdokHeight(lon, lat) {
  const z = 15;
  const size = 180 / 2 ** z;
  const x = Math.floor((lon + 180) / size);
  const y = Math.floor((lat + 90) / size); // TMS: counted from the south
  const mesh = await cached(`m${x}/${y}`, () => loadMesh(z, x, y));
  if (!mesh) return undefined;
  const pu = (((lon + 180) / size) % 1) * 32767;
  const pv = (((lat + 90) / size) % 1) * 32767;
  const { u, v, h, indices } = mesh;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
    const d = (v[b] - v[c]) * (u[a] - u[c]) + (u[c] - u[b]) * (v[a] - v[c]);
    if (!d) continue;
    const s = ((v[b] - v[c]) * (pu - u[c]) + (u[c] - u[b]) * (pv - v[c])) / d;
    const r = ((v[c] - v[a]) * (pu - u[c]) + (u[a] - u[c]) * (pv - v[c])) / d;
    if (s >= -1e-6 && r >= -1e-6 && s + r <= 1 + 1e-6) return s * h[a] + r * h[b] + (1 - s - r) * h[c];
  }
  return undefined;
}

async function loadTerrarium(z, x, y) {
  const response = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`);
  const png = Buffer.from(await response.arrayBuffer());
  const data = [];
  let channels = 3;
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString('ascii', at + 4, at + 8);
    if (type === 'IHDR') channels = png[at + 17] === 6 ? 4 : 3;
    if (type === 'IDAT') data.push(png.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = 256 * channels;
  const out = Buffer.alloc(256 * stride);
  for (let row = 0; row < 256; row++) {
    const filter = raw[row * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? out[row * stride + i - channels] : 0;
      const up = row ? out[(row - 1) * stride + i] : 0;
      const upLeft = i >= channels && row ? out[(row - 1) * stride + i - channels] : 0;
      const g = left + up - upLeft;
      const [dl, du, dul] = [Math.abs(g - left), Math.abs(g - up), Math.abs(g - upLeft)];
      const predicted = [0, left, up, (left + up) >> 1, dl <= du && dl <= dul ? left : du <= dul ? up : upLeft][filter];
      out[row * stride + i] = (raw[row * (stride + 1) + 1 + i] + predicted) & 255;
    }
  }
  return { out, channels };
}

/** World elevation as ellipsoidal height. */
export async function worldHeight(lon, lat, zoom = 14) {
  const n = 2 ** zoom;
  const fx = ((lon + 180) / 360) * n;
  const fy = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const tile = await cached(`t${zoom}/${Math.floor(fx)}/${Math.floor(fy)}`, () => loadTerrarium(zoom, Math.floor(fx), Math.floor(fy)));
  const k = Math.floor((fy % 1) * 256) * 256 * tile.channels + Math.floor((fx % 1) * 256) * tile.channels;
  const [r, g, b] = [tile.out[k], tile.out[k + 1], tile.out[k + 2]];
  return Math.max(0, r * 256 + g + b / 256 - 32768) + meanSeaLevel(lat, lon);
}
