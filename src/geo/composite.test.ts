import { describe, expect, it } from 'vitest';
import { compositeGrid } from './composite';

const rect = { west: 0, south: 0, east: 2, north: 2 };

describe('compositeGrid', () => {
  it('lays rows north to south and columns west to east', () => {
    const grid = compositeGrid(rect, 3, () => false, () => 0, (lon, lat) => lon * 10 + lat);
    expect(Array.from(grid)).toEqual([2, 12, 22, 1, 11, 21, 0, 10, 20]);
  });

  it('uses the Dutch height inside the mask and the world height outside', () => {
    const grid = compositeGrid(rect, 3, (lon) => lon < 1, () => 100, () => 5);
    expect(Array.from(grid)).toEqual([100, 5, 5, 100, 5, 5, 100, 5, 5]);
  });

  it('falls back to the world height when the Dutch tile has no value there', () => {
    const grid = compositeGrid(rect, 2, () => true, () => undefined, () => 7);
    expect(Array.from(grid)).toEqual([7, 7, 7, 7]);
  });
});
