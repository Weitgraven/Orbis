/** PDOK paints places without an aerial photo pure white (open water, mostly). */
const isWhite = (data: Uint8ClampedArray, i: number) => data[i * 4]! >= 250 && data[i * 4 + 1]! >= 250 && data[i * 4 + 2]! >= 250;

/** Smaller white areas are taken to be real, such as a bright roof cut by the tile edge. */
const MIN_PIXELS = 256;

/**
 * Makes large white areas transparent. Only areas reaching the tile edge count, unless `anywhere`:
 * zoomed out, a whole lake fits inside one tile and no roof is that big. Returns whether anything changed.
 */
export function clearNoData(rgba: Uint8ClampedArray, size: number, anywhere = false): boolean {
  const seen = new Uint8Array(size * size);
  let changed = false;
  for (let start = 0; start < size * size; start++) {
    const x0 = start % size;
    const onEdge = x0 === 0 || x0 === size - 1 || start < size || start >= size * (size - 1);
    if (!(anywhere || onEdge) || seen[start] || !isWhite(rgba, start)) continue;
    seen[start] = 1;
    const region = [start];
    for (let n = 0; n < region.length; n++) {
      const i = region[n]!;
      const x = i % size;
      for (const next of [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, i - size, i + size]) {
        if (next < 0 || next >= size * size || seen[next] || !isWhite(rgba, next)) continue;
        seen[next] = 1;
        region.push(next);
      }
    }
    if (region.length < (anywhere ? MIN_PIXELS / 4 : MIN_PIXELS)) continue;
    for (const i of region) rgba[i * 4 + 3] = 0;
    changed = true;
  }
  return changed;
}
