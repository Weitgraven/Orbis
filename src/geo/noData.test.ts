import { describe, expect, it } from 'vitest';
import { clearNoData } from './noData';

const SIZE = 64;

/** A grey tile with white squares painted on it. */
function tile(...squares: [x: number, y: number, side: number][]) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4).fill(100);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  for (const [x, y, side] of squares) {
    for (let row = y; row < y + side; row++) data.fill(255, (row * SIZE + x) * 4, (row * SIZE + x + side) * 4);
  }
  return data;
}
const alpha = (data: Uint8ClampedArray, x: number, y: number) => data[(y * SIZE + x) * 4 + 3];

describe('clearNoData', () => {
  it('makes a large white area at the tile edge transparent', () => {
    const data = tile([0, 0, 32]);
    expect(clearNoData(data, SIZE)).toBe(true);
    expect(alpha(data, 0, 0)).toBe(0);
    expect(alpha(data, 31, 31)).toBe(0);
    expect(alpha(data, 40, 40)).toBe(255);
  });

  it('keeps a white roof inside the tile', () => {
    const data = tile([20, 20, 24]);
    expect(clearNoData(data, SIZE)).toBe(false);
    expect(alpha(data, 30, 30)).toBe(255);
  });

  it('keeps small white specks on the edge', () => {
    const data = tile([0, 10, 8]);
    expect(clearNoData(data, SIZE)).toBe(false);
    expect(alpha(data, 0, 10)).toBe(255);
  });

  it('clears an enclosed white area when the whole tile is zoomed out', () => {
    const data = tile([20, 20, 24]);
    expect(clearNoData(data, SIZE, true)).toBe(true);
    expect(alpha(data, 30, 30)).toBe(0);
  });

  it('also clears white that JPEG compression left slightly off', () => {
    const data = tile([0, 0, 32]);
    for (let i = 0; i < data.length; i += 4) if (data[i] === 255) data[i + 2] = 251;
    expect(clearNoData(data, SIZE)).toBe(true);
  });
});
