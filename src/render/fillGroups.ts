/**
 * Draped fills that are drawn together must have one colour or lie apart. Otherwise Cesium paints
 * one fill's colour where another one is. Fills of countries and larger are drawn one by one:
 * together they still left holes.
 */
export interface Fill {
  color: string;
  alone?: boolean;
  rect: { west: number; south: number; east: number; north: number };
}

const touch = (a: Fill['rect'], b: Fill['rect']) => a.west <= b.east && b.west <= a.east && a.south <= b.north && b.south <= a.north;

export function fillGroups<T extends Fill>(fills: T[], limit = 2000): T[][] {
  const groups: { fills: T[]; colors: Set<string> }[] = [];
  const alone: T[][] = [];
  for (const fill of fills) {
    if (fill.alone) {
      alone.push([fill]);
      continue;
    }
    const fits = groups.find(
      (g) =>
        g.fills.length < limit &&
        // One colour in the group, and it is this one: nothing to compare.
        ((g.colors.size === 1 && g.colors.has(fill.color)) || g.fills.every((other) => other.color === fill.color || !touch(other.rect, fill.rect))),
    );
    if (fits) {
      fits.fills.push(fill);
      fits.colors.add(fill.color);
    } else groups.push({ fills: [fill], colors: new Set([fill.color]) });
  }
  return [...groups.map((g) => g.fills), ...alone];
}
