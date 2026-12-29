import { describe, expect, it } from 'vitest';
import { fillGroups } from './fillGroups';

const fill = (name: string, color: string, west: number, east: number) => ({ name, color, rect: { west, east, south: 0, north: 10 } });
const names = (groups: { name: string }[][]) => groups.map((g) => g.map((f) => f.name));

describe('grouping draped fills', () => {
  it('never puts different colours together where their rectangles overlap', () => {
    expect(names(fillGroups([fill('a', 'red', 0, 10), fill('b', 'green', 5, 15)]))).toEqual([['a'], ['b']]);
    // Touching counts: the edges of the two would share pixels.
    expect(names(fillGroups([fill('a', 'red', 0, 10), fill('b', 'green', 10, 20)]))).toEqual([['a'], ['b']]);
  });

  it('keeps together what may be drawn at once', () => {
    expect(names(fillGroups([fill('a', 'red', 0, 10), fill('b', 'red', 5, 15), fill('c', 'green', 30, 40)]))).toEqual([['a', 'b', 'c']]);
    expect(names(fillGroups([fill('a', 'red', 0, 10), fill('b', 'green', 5, 15), fill('c', 'red', 8, 9)]))).toEqual([['a', 'c'], ['b']]);
  });

  it('draws a fill that asks for it on its own', () => {
    const big = { ...fill('b', 'red', 0, 10), alone: true };
    expect(names(fillGroups([fill('a', 'red', 0, 10), big, fill('c', 'red', 0, 10)]))).toEqual([['a', 'c'], ['b']]);
    expect(names(fillGroups([big, fill('a', 'red', 0, 10)]))).toEqual([['a'], ['b']]);
  });

  it('limits the size of a group', () => {
    const many = Array.from({ length: 5 }, (_, i) => fill(`${i}`, 'red', 0, 1));
    expect(fillGroups(many, 2).map((g) => g.length)).toEqual([2, 2, 1]);
  });
});
