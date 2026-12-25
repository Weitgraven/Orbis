import { describe, expect, it } from 'vitest';
import { rasterizeMesh } from './rasterize';

const MAX = 32767;

/** A unit square of two triangles; u runs west to east, v south to north, as in quantized-mesh. */
const square = {
  u: [0, MAX, 0, MAX],
  v: [0, 0, MAX, MAX],
  indices: [0, 1, 2, 1, 3, 2],
};

describe('rasterizeMesh', () => {
  it('returns rows north to south and interpolates between vertices', () => {
    // height 0 in the south-west, rising 100 m to the east and 10 m to the north
    const mesh = { ...square, height: [0, (100 / 110) * MAX, (10 / 110) * MAX, MAX], min: 0, max: 110 };
    const grid = rasterizeMesh(mesh, 3);
    const expected = [10, 60, 110, 5, 55, 105, 0, 50, 100];
    expected.forEach((h, i) => expect(grid[i]).toBeCloseTo(h, 1));
  });

  it('leaves points outside every triangle as NaN', () => {
    const grid = rasterizeMesh({ u: [0, MAX, 0], v: [0, 0, MAX], height: [0, 0, 0], indices: [0, 1, 2], min: 5, max: 5 }, 3);
    expect(grid[6]).toBeCloseTo(5); // south-west corner
    expect(grid[2]).toBeNaN(); // north-east corner
  });
});
