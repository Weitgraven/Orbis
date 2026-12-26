import { describe, expect, it } from 'vitest';
import type { Position } from '../kml/model';
import { handles, insertVertex, moveVertex, overlayCorner, removeVertex, resizeOverlay, type Editable } from './shape';

const ground = { altitudeMode: 'clampToGround' as const, extrude: false };
const line: Editable = { type: 'line', tessellate: true, positions: [[0, 0, 5], [2, 0, 7]], ...ground };
const polygon: Editable = { type: 'polygon', outer: [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 0, 0]], holes: [], ...ground };

describe('shape editing', () => {
  it('offers a handle per corner and one between neighbours', () => {
    expect(handles(line).map((h) => [h.kind, h.index])).toEqual([['vertex', 0], ['vertex', 1], ['middle', 1]]);
    // A closed ring counts its repeated point once, and has a middle on the closing edge.
    expect(handles(polygon).filter((h) => h.kind === 'vertex')).toHaveLength(3);
    expect(handles(polygon).filter((h) => h.kind === 'middle')).toHaveLength(3);
  });
  it('moves a point sideways and keeps its height', () => {
    expect((moveVertex(line, 0, 1, 9, 9) as { positions: Position[] }).positions).toEqual([[0, 0, 5], [9, 9, 7]]);
  });
  it('inserts between neighbours', () => {
    expect((insertVertex(line, 0, 1) as { positions: Position[] }).positions[1]).toEqual([1, 0, 6]);
  });
  it('removes a point but not below what the shape needs', () => {
    expect(removeVertex(line, 0, 0)).toBe(line);
    expect(removeVertex(polygon, 0, 0)).toBe(polygon);
  });
});

describe('overlay handles', () => {
  const box = { north: 1, south: -1, east: 1, west: -1 };
  it('puts the corner where the rotated image has it, and resizes around the centre', () => {
    const corner = overlayCorner(box, 90);
    expect(corner[0]).toBeCloseTo(-1, 2);
    expect(corner[1]).toBeCloseTo(1, 2);
    const bigger = resizeOverlay(box, 90, [-2, 2]);
    expect(bigger.north).toBeCloseTo(2, 2);
    expect(bigger.east).toBeCloseTo(2, 2);
  });
});
