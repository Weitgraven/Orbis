import { describe, expect, it } from 'vitest';
import { createBorderOffset } from './borderOffset';

const metresEast = (m: number) => 6 + m / (111_320 * Math.cos((51 * Math.PI) / 180));
const offset = createBorderOffset([[6, 51, -10]], 500);

describe('createBorderOffset', () => {
  it('gives the measured difference on the border', () => expect(offset(6, 51)).toBeCloseTo(-10));
  it('fades with distance', () => expect(offset(metresEast(250), 51)).toBeCloseTo(-5, 1));
  it('is zero beyond the radius', () => {
    expect(offset(metresEast(501), 51)).toBe(0);
    expect(offset(2, 48)).toBe(0);
  });
  it('blends between neighbouring samples', () => {
    const two = createBorderOffset([[6, 51, -10], [metresEast(200), 51, -2]], 500);
    const middle = two(metresEast(100), 51);
    expect(middle).toBeLessThan(-4);
    expect(middle).toBeGreaterThan(-6);
  });
});
