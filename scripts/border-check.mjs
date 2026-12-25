// Difference (world minus PDOK) at Dutch points close to the border: the size of the terrain step.
import { readFileSync } from 'node:fs';
import { pdokHeight, worldHeight } from './elevation.mjs';

const polygons = JSON.parse(readFileSync('src/geo/nl-boundary.json', 'utf8'));
const ring = polygons.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
for (const [name, box] of Object.entries({
  'Vaalserberg (forest hills)': [5.9, 50.75, 6.03, 50.8],
  'Zeeland/Brabant (flat)': [4.2, 51.3, 5.2, 51.5],
  'Twente/Gelderland (flat)': [6.3, 51.85, 7.1, 52.5],
})) {
  const points = ring.filter(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3]).filter((_, i) => i % 4 === 0).slice(0, 60);
  const diffs = [];
  for (const [x, y] of points) {
    const dutch = await pdokHeight(x, y);
    if (dutch !== undefined && dutch > 20) diffs.push((await worldHeight(x, y)) - dutch);
  }
  diffs.sort((a, b) => a - b);
  const q = (f) => diffs[Math.floor(f * (diffs.length - 1))]?.toFixed(1);
  console.log(`${name}: n=${diffs.length} min ${q(0)} median ${q(0.5)} p90 ${q(0.9)} max ${q(1)}`);
}
