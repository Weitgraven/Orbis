import type { Rect } from './tiles';

/** Builds a size x size height grid, rows north to south, columns west to east. */
export function compositeGrid(
  rect: Rect,
  size: number,
  inNl: (lon: number, lat: number) => boolean,
  nlHeight: (lon: number, lat: number) => number | undefined,
  worldHeight: (lon: number, lat: number) => number,
): Float32Array {
  const grid = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    const lat = rect.north - ((rect.north - rect.south) * row) / (size - 1);
    for (let col = 0; col < size; col++) {
      const lon = rect.west + ((rect.east - rect.west) * col) / (size - 1);
      const nl = inNl(lon, lat) ? nlHeight(lon, lat) : undefined;
      grid[row * size + col] = nl ?? worldHeight(lon, lat);
    }
  }
  return grid;
}
