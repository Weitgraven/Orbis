import { describe, expect, it } from 'vitest';
import { clampPosition } from './movable';

describe('a window that was dragged', () => {
  it('stays where it was put', () => {
    expect(clampPosition([100, 200], [340, 300], [1440, 900])).toEqual([100, 200]);
  });

  it('stays within reach when it was pushed off the screen or the screen got smaller', () => {
    expect(clampPosition([-50, -20], [340, 300], [1440, 900])).toEqual([0, 0]);
    expect(clampPosition([1400, 880], [340, 300], [900, 600])).toEqual([560, 300]);
    expect(clampPosition([10, 50], [340, 700], [900, 600])).toEqual([10, 0]);
  });
});
