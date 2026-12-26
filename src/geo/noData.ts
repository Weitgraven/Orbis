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

/** Scaled down, some blank squares turn blue-white: green and blue stay full, red drops a little. */
const isBlueWhite = (data: Uint8ClampedArray, i: number) =>
  data[i * 4]! >= ALMOST_WHITE && data[i * 4 + 1]! >= WHITE && data[i * 4 + 2]! >= WHITE;

const isOnEdge = (i: number, size: number) => i < size || i >= size * (size - 1) || i % size === 0 || i % size === size - 1;

function neighbours(i: number, size: number): number[] {
  const x = i % size;
  return [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size].filter((n) => n >= 0 && n < size * size);
}

/** Smaller white areas are taken to be real, such as a bright roof cut by the tile edge. */
const MIN_PIXELS = 256;
/** Zoomed out, the tip of a lake lying mostly in the next tile can be this small. */
const MIN_TIP_PIXELS = 8;
/** Up to these zoom levels a whole lake fits in a tile, and at the coarser one a roof is a pixel or two. */
const ENCLOSED_LEVEL = 13;
const FAR_LEVEL = 11;
const MIN_FAR_PIXELS = 16;

/**
 * Makes large white areas transparent. Close up only areas reaching the tile edge count; zoomed out,
 * also enclosed ones, smaller the further out. Returns whether anything changed.
 */
export function clearNoData(rgba: Uint8ClampedArray, size: number, level = Infinity): boolean {
  const anywhere = level <= ENCLOSED_LEVEL;
  const enclosed = level <= FAR_LEVEL ? MIN_FAR_PIXELS : MIN_PIXELS / 4;
  const seen = new Uint8Array(size * size);
  let changed = false;
  const isWhite = (i: number) => atLeast(rgba, i, WHITE) || (anywhere && isBlueWhite(rgba, i));
  for (let start = 0; start < size * size; start++) {
    if (!(anywhere || isOnEdge(start, size)) || seen[start] || !isWhite(start)) continue;
    seen[start] = 1;
    const region = [start];
    for (let n = 0; n < region.length; n++) {
      for (const next of neighbours(region[n]!, size)) {
        if (seen[next] || !isBlank(rgba, next)) continue;
        seen[next] = 1;
        region.push(next);
      }
    }
    const white = region.reduce((count, i) => count + (isWhite(i) ? 1 : 0), 0);
    const reachesEdge = anywhere && region.some((i) => isOnEdge(i, size));
    if (white < (reachesEdge ? MIN_TIP_PIXELS : anywhere ? enclosed : MIN_PIXELS)) continue;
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
