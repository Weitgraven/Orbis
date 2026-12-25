import { describe, expect, it } from 'vitest';
import { classifyRect, createRowMask, isInNetherlands } from './nlMask';

describe('isInNetherlands', () => {
  it.each([
    ['Utrecht', 5.1216, 52.0907, true],
    ['Maastricht', 5.69, 50.851, true],
    ['Texel', 4.8, 53.07, true],
    ['Antwerp', 4.4025, 51.2194, false],
    ['Aachen', 6.0839, 50.7753, false],
    ['London', -0.1276, 51.5072, false],
  ])('%s', (_name, lon, lat, expected) => {
    expect(isInNetherlands(lon, lat)).toBe(expected);
  });
});

describe('classifyRect (degrees: west, south, east, north)', () => {
  it('inside', () => expect(classifyRect(5.1, 52.08, 5.14, 52.1)).toBe('inside'));
  it('outside', () => expect(classifyRect(2.0, 48.8, 2.5, 49.0)).toBe('outside'));
  it('border', () => expect(classifyRect(5.9, 50.7, 6.1, 50.8)).toBe('border'));
  it('a rectangle holding the whole country is a border case', () =>
    expect(classifyRect(0, 45, 11.25, 56.25)).toBe('border'));
});

describe('createRowMask', () => {
  it('agrees with isInNetherlands over a grid along the border', () => {
    const inNl = createRowMask();
    for (let row = 0; row < 40; row++) {
      const lat = 50.7 + row * 0.07;
      for (let col = 0; col < 40; col++) {
        const lon = 3.3 + col * 0.1;
        expect(inNl(lon, lat)).toBe(isInNetherlands(lon, lat));
      }
    }
  });
});
