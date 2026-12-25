/** PDOK paints places without an aerial photo white (open water, mostly), blurred a little by JPEG. */
const WHITE = 250;
/** JPEG leaves a ragged rim of almost-white around those areas; it goes along when it touches one. */
const ALMOST_WHITE = 232;

/** Some blank areas come with a solid black strip. */
const BLACK = 6;
/** Pixels of blurred edge removed around a blank area; it lies in open water, so little is lost. */
const TRIM = 2;

const isBlank = (data: Uint8ClampedArray, i: number) =>
  atLeast(data, i, ALMOST_WHITE) || (data[i * 4]! <= BLACK && data[i * 4 + 1]! <= BLACK && data[i * 4 + 2]! <= BLACK);

const atLeast = (data: Uint8ClampedArray, i: number, level: number) =>
  data[i * 4]! >= level && data[i * 4 + 1]! >= level && data[i * 4 + 2]! >= level;

const isOnEdge = (i: number, size: number) => i < size || i >= size * (size - 1) || i % size === 0 || i % size === size - 1;

function neighbours(i: number, size: number): number[] {
  const x = i % size;
  return [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size].filter((n) => n >= 0 && n < size * size);
}

/** Smaller white areas are taken to be real, such as a bright roof cut by the tile edge. */
const MIN_PIXELS = 256;
/** Zoomed out, the tip of a lake lying mostly in the next tile can be this small. */
const MIN_TIP_PIXELS = 8;

/**
 * Makes large white areas transparent. Only areas reaching the tile edge count, unless `anywhere`:
 * zoomed out, a whole lake fits inside one tile and no roof is that big. Returns whether anything changed.
 */
export function clearNoData(rgba: Uint8ClampedArray, size: number, anywhere = false): boolean {
  const seen = new Uint8Array(size * size);
  let changed = false;
  for (let start = 0; start < size * size; start++) {
    if (!(anywhere || isOnEdge(start, size)) || seen[start] || !atLeast(rgba, start, WHITE)) continue;
    seen[start] = 1;
    const region = [start];
    for (let n = 0; n < region.length; n++) {
      for (const next of neighbours(region[n]!, size)) {
        if (seen[next] || !isBlank(rgba, next)) continue;
        seen[next] = 1;
        region.push(next);
      }
    }
    const white = region.reduce((count, i) => count + (atLeast(rgba, i, WHITE) ? 1 : 0), 0);
    const reachesEdge = anywhere && region.some((i) => isOnEdge(i, size));
    if (white < (reachesEdge ? MIN_TIP_PIXELS : anywhere ? MIN_PIXELS / 4 : MIN_PIXELS)) continue;
    for (const i of region) rgba[i * 4 + 3] = 0;
    let edge = region;
    for (let step = 0; step < TRIM; step++) {
      edge = edge.flatMap((i) =>
        neighbours(i, size).filter((next) => {
          if (!rgba[next * 4 + 3]) return false;
          rgba[next * 4 + 3] = 0;
          return true;
        }),
      );
    }
    changed = true;
  }
  return changed;
}
