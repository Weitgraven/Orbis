// Downloads the Dutch national boundary (PDOK, CC BY 4.0) and simplifies it to about 30 m.
import { writeFileSync } from 'node:fs';

const url =
  'https://service.pdok.nl/kadaster/bestuurlijkegebieden/wfs/v1_0?service=WFS&version=2.0.0&request=GetFeature&typeName=bestuurlijkegebieden:Landgebied&outputFormat=application/json&srsName=EPSG:4326';
const TOLERANCE = 0.0003; // degrees

function simplify(points) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const dx = points[b][0] - ax;
    const dy = points[b][1] - ay;
    let worst = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const px = points[i][0] - ax;
      const py = points[i][1] - ay;
      const t = dx || dy ? Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy))) : 0;
      const d = Math.hypot(px - t * dx, py - t * dy);
      if (d > worst) [worst, at] = [d, i];
    }
    if (worst > TOLERANCE) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return points.filter((_, i) => keep[i]).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
}

const data = await (await fetch(url)).json();
const polygons = data.features
  .flatMap((f) => f.geometry.coordinates)
  .map((rings) => rings.map(simplify).filter((r) => r.length >= 4))
  .filter((rings) => rings.length);
writeFileSync('src/geo/nl-boundary.json', JSON.stringify(polygons));
console.log(polygons.length, 'polygons', polygons.flat(2).length, 'points');
