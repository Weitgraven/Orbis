import { describe, expect, it } from 'vitest';
import { dialHeight, dialMarks, dialPosition, HIGHEST, LOWEST, scaleBar } from './altitude';

describe('altitude dial', () => {
  it('runs from the lowest to the highest and stays within', () => {
    expect(dialPosition(LOWEST)).toBe(0);
    expect(dialPosition(HIGHEST)).toBe(1);
    expect(dialPosition(-4)).toBe(0);
    expect(dialHeight(2)).toBeCloseTo(HIGHEST);
  });

  it('gives back the height it was given', () => {
    for (const metres of [100, 1368, 600_000]) expect(dialHeight(dialPosition(metres))).toBeCloseTo(metres);
  });

  it('gives every tenfold the same room', () => {
    expect(dialPosition(10_000) - dialPosition(1000)).toBeCloseTo(dialPosition(1_000_000) - dialPosition(100_000));
  });

  it('labels the tenfolds in the chosen units', () => {
    const labels = (units: 'metric' | 'imperial') => dialMarks(units).flatMap((m) => m.label ?? []);
    expect(labels('metric')).toEqual(['100 m', '1 km', '10 km', '100 km', '1,000 km', '10,000 km']);
    expect(labels('imperial')[0]).toBe('1,000 ft');
    expect(dialMarks('nautical').every((m) => m.at > 0 && m.at < 1)).toBe(true);
  });
});

describe('scale bar', () => {
  it('is a round distance that fits', () => {
    expect(scaleBar(1, 120, 'metric')).toEqual({ pixels: 100, label: '100 m' });
    expect(scaleBar(50, 120, 'metric')).toEqual({ pixels: 100, label: '5 km' });
    expect(scaleBar(100, 120, 'nautical')).toEqual({ pixels: 92.6, label: '5 NM' });
    expect(scaleBar(NaN, 120, 'metric')).toBeUndefined();
  });
});
