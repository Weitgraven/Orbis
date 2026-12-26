import { describe, expect, it } from 'vitest';
import { terrainKind } from './terrainKind';
import { geographicRect } from './tiles';

/** The tile at this level that holds a point. */
const tile = (lon: number, lat: number, level: number) => geographicRect(Math.floor((lon + 180) / (180 / 2 ** level)), Math.floor((90 - lat) / (180 / 2 ** level)), level);

describe('terrainKind', () => {
  // PDOK's terrain tiles hold only zeros up to level 13 (checked 2026-12-26).
  it('takes the world elevation until PDOK has real heights', () => {
    for (const level of [9, 12, 13]) expect(terrainKind(tile(5.83, 52.09, level), level)).toBe('outside');
  });

  it('takes PDOK inside the Netherlands from level 14', () => {
    expect(terrainKind(tile(5.83, 52.09, 14), 14)).toBe('inside');
    expect(terrainKind(tile(5.83, 52.09, 15), 15)).toBe('inside');
    expect(terrainKind(tile(10, 48, 14), 14)).toBe('outside');
  });
});
