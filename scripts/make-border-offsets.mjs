// Measures PDOK minus world height every ~250 m along the Dutch border: src/geo/border-offsets.json
// Data: PDOK 3D Basisvoorziening (CC BY 4.0) and AWS Terrain Tiles. Run once; takes a few minutes.
import { readFileSync, writeFileSync } from 'node:fs';
import { pdokHeight, worldHeight } from './elevation.mjs';

const SPACING = 250;
const polygons = JSON.parse(readFileSync('src/geo/nl-boundary.json', 'utf8'));
const rings = polygons.flat();

function inside(lon, lat) {
  let result = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) result = !result;
    }
  }
  return result;
}

/** Points every SPACING metres, each moved 30 m into the Netherlands where PDOK has data. */
function* points() {
  for (const ring of rings) {
    let carried = 0;
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[(i + 1) % ring.length];
      const kx = 111_320 * Math.cos((ay * Math.PI) / 180);
      const dx = (bx - ax) * kx;
      const dy = (by - ay) * 111_320;
      const length = Math.hypot(dx, dy);
      if (!length) continue;
      for (; carried < length; carried += SPACING) {
        const x = ax + ((bx - ax) * carried) / length;
        const y = ay + ((by - ay) * carried) / length;
        for (const side of [1, -1]) {
          const px = x + (side * 30 * -dy) / length / kx;
          const py = y + (side * 30 * dx) / length / 111_320;
          if (inside(px, py)) {
            yield [px, py];
            break;
          }
        }
      }
      carried -= length;
    }
  }
}

const samples = [];
let count = 0;
for (const [lon, lat] of points()) {
  if (++count % 500 === 0) console.log(count, 'points,', samples.length, 'kept');
  const dutch = await pdokHeight(lon, lat);
  if (dutch === undefined || dutch <= 20) continue; // no PDOK data here (open water)
  const difference = dutch - (await worldHeight(lon, lat));
  if (Math.abs(difference) < 0.3 || Math.abs(difference) > 30) continue;
  samples.push([Number(lon.toFixed(5)), Number(lat.toFixed(5)), Number(difference.toFixed(1))]);
}
writeFileSync('src/geo/border-offsets.json', JSON.stringify(samples));
console.log(count, 'points,', samples.length, 'kept');
