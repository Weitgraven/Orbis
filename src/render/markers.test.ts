import { describe, expect, it } from 'vitest';
import { MARKERS, markerFile, markerOf } from './markers';

describe('markers', () => {
  it('has a drop pin first and unique names', () => {
    expect(MARKERS[0]!.name).toBe('pin');
    expect(new Set(MARKERS.map((m) => m.name)).size).toBe(MARKERS.length);
  });
  it('knows its own file again, also a numbered copy', () => {
    expect(markerOf(`files/${markerFile('flag')}`)).toBe('flag');
    expect(markerOf('files/2-orbis-star.png')).toBe('star');
    expect(markerOf('files/photo.png')).toBeUndefined();
    expect(markerOf('http://example.org/orbis-nope.png')).toBeUndefined();
    expect(markerOf(undefined)).toBeUndefined();
  });
  it('touches the ground inside its own picture', () => {
    for (const { hotSpot } of MARKERS) {
      expect(hotSpot.x).toBeGreaterThanOrEqual(0);
      expect(hotSpot.x).toBeLessThanOrEqual(1);
      expect(hotSpot.y).toBeGreaterThanOrEqual(0);
      expect(hotSpot.y).toBeLessThanOrEqual(1);
    }
  });
});
