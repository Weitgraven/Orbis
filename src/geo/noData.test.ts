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
    expect(clearNoData(data, SIZE, 13)).toBe(true);
    expect(alpha(data, 30, 30)).toBe(0);
  });

  it('also clears white that JPEG compression left slightly off', () => {
    const data = tile([0, 0, 32]);
    for (let i = 0; i < data.length; i += 4) if (data[i] === 255) data[i + 2] = 251;
    expect(clearNoData(data, SIZE)).toBe(true);
  });

  it('also clears the off-white rim that JPEG leaves around a blank area', () => {
    const data = tile([0, 0, 32]);
    for (let row = 0; row < 32; row++) data.fill(236, (row * SIZE + 32) * 4, (row * SIZE + 35) * 4);
    clearNoData(data, SIZE);
    expect(alpha(data, 34, 10)).toBe(0);
    expect(alpha(data, 37, 10)).toBe(255);
  });

  it('leaves light ground that touches no blank area', () => {
    const data = tile();
    data.fill(236, 0, 32 * SIZE * 4);
    expect(clearNoData(data, SIZE)).toBe(false);
  });

  it('trims two more pixels of blurred edge around a blank area', () => {
    const data = tile([0, 0, 32]);
    clearNoData(data, SIZE);
    expect(alpha(data, 33, 10)).toBe(0);
    expect(alpha(data, 34, 10)).toBe(255);
  });

  it('takes black strips next to a blank area along', () => {
    const data = tile([0, 0, 32]);
    for (let row = 0; row < 32; row++) data.fill(2, (row * SIZE + 32) * 4, (row * SIZE + 40) * 4);
    clearNoData(data, SIZE);
    expect(alpha(data, 39, 10)).toBe(0);
  });

  it('zoomed out, clears the small tip of a lake that lies mostly in the next tile', () => {
    const data = tile([10, 0, 5]);
    expect(clearNoData(data, SIZE, 13)).toBe(true);
    expect(alpha(data, 12, 2)).toBe(0);
  });

  it('zoomed out, keeps a small white speck inside the tile', () => {
    const data = tile([20, 20, 5]);
    expect(clearNoData(data, SIZE, 13)).toBe(false);
  });

  // PDOK leaves lone blank squares on the water. Far out one is a few pixels, far bigger than any roof.
  it('far out, clears a lone blank square that is only a few pixels', () => {
    const data = tile([20, 20, 7]);
    expect(clearNoData(data, SIZE, 10)).toBe(true);
    expect(alpha(data, 23, 23)).toBe(0);
  });

  it('far out, keeps a single bright speck', () => {
    const data = tile([20, 20, 3]);
    expect(clearNoData(data, SIZE, 10)).toBe(false);
  });

  // Seen on the IJsselmeer at level 9: blank squares of 239-247, 255, 255.
  const blueWhite = () => {
    const data = tile([20, 20, 8]);
    for (let i = 0; i < data.length; i += 4) if (data[i] === 255) data[i] = 240;
    return data;
  };

  it('zoomed out, clears a blank square that came out blue-white', () => {
    const data = blueWhite();
    expect(clearNoData(data, SIZE, 9)).toBe(true);
    expect(alpha(data, 23, 23)).toBe(0);
  });

  it('close up, keeps a blue-white area', () => {
    expect(clearNoData(blueWhite(), SIZE, 17)).toBe(false);
  });
});
