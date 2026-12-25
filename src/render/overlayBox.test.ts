import { describe, expect, it } from 'vitest';
import { rotatedBox } from './overlayBox';

describe('rotatedBox', () => {
  const box = { north: 1, south: -1, east: 2, west: -2 };
  it('is the box itself without rotation', () => {
    const out = rotatedBox(box, 0);
    for (const key of ['north', 'south', 'east', 'west'] as const) expect(out[key]).toBeCloseTo(box[key], 3);
  });
  it('swaps width and height (in metres) at 90 degrees', () => {
    const out = rotatedBox(box, 90);
    expect(out.north).toBeCloseTo(2, 2);
    expect(out.east).toBeCloseTo(1, 2);
  });
});
