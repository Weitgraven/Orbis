import { describe, expect, it } from 'vitest';
import { addPoint, finishRuler, newRuler, outline, removeLastPoint, results, shownPoints } from './ruler';

describe('ruler', () => {
  it('ends a line and a circle at the second click and starts over at the next', () => {
    for (const tool of ['line', 'circle'] as const) {
      let ruler = addPoint(addPoint(newRuler(tool), [0, 0]), [1, 0]);
      expect(ruler.done).toBe(true);
      ruler = addPoint(ruler, [2, 0]);
      expect(ruler).toEqual({ tool, points: [[2, 0]], done: false });
    }
  });

  it('ignores a double click on the last point of a finished line', () => {
    const line = addPoint(addPoint(newRuler('line'), [0, 0]), [1, 0]);
    expect(addPoint(line, [1, 0])).toBe(line);
  });

  it('keeps adding to a path until it is finished, and drops the double click', () => {
    let ruler = addPoint(addPoint(addPoint(newRuler('path'), [0, 0]), [1, 0]), [1, 0.00000001]);
    expect(ruler.done).toBe(false);
    ruler = finishRuler(ruler);
    expect(ruler).toEqual({ tool: 'path', points: [[0, 0], [1, 0]], done: true });
  });

  it('cannot be finished with too few points', () => {
    expect(finishRuler(addPoint(addPoint(newRuler('polygon'), [0, 0]), [1, 0])).done).toBe(false);
  });

  it('follows the pointer until it is done', () => {
    const open = addPoint(newRuler('path'), [0, 0]);
    expect(shownPoints(open, [1, 0])).toEqual([[0, 0], [1, 0]]);
    expect(shownPoints(finishRuler(addPoint(open, [1, 0])), [5, 5])).toEqual([[0, 0], [1, 0]]);
  });

  it('can take back a point, which reopens a finished shape', () => {
    const line = addPoint(addPoint(newRuler('line'), [0, 0]), [1, 0]);
    expect(removeLastPoint(line)).toEqual({ tool: 'line', points: [[0, 0]], done: false });
  });

  it('measures what each tool is for', () => {
    expect(results('line', [[0, 0], [1, 0]])).toMatchObject({ length: expect.closeTo(111_319.491, 2), bearing: expect.closeTo(90, 6) });
    expect(results('path', [[0, 0], [1, 0], [2, 0]]).length).toBeCloseTo(222_638.98, 1);
    const polygon = results('polygon', [[0, 0], [1, 0], [1, 1], [0, 1]]);
    expect(polygon.perimeter! / 1000).toBeCloseTo(443.771, 2);
    expect(polygon.area! / 1e6).toBeCloseTo(12_308.778, 2);
    const circle = results('circle', [[0, 0], [1, 0]]);
    expect(circle.radius).toBeCloseTo(111_319.491, 2);
    expect(circle.area! / (Math.PI * 111_319.491 ** 2)).toBeCloseTo(1, 3);
    expect(results('path', [[0, 0]])).toEqual({});
  });

  it('draws a closed outline for areas', () => {
    expect(outline('polygon', [[0, 0], [1, 0], [1, 1]]).at(-1)).toEqual([0, 0]);
    const ring = outline('circle', [[0, 0], [1, 0]]);
    expect(ring.at(-1)).toEqual(ring[0]);
    expect(ring.length).toBeGreaterThan(36);
  });
});

describe('route', () => {
  const via = { line: [[0, 0], [0.5, 0.2], [1, 0]] as [number, number][], distance: 130_000, duration: 5400 };
  const picked = addPoint(addPoint(newRuler('route'), [0, 0]), [1, 0]);

  it('takes as many points as the user wants', () => {
    expect(picked.done).toBe(false);
    expect(finishRuler(picked).done).toBe(true);
  });

  it('measures and draws the road, not the straight line', () => {
    expect(results('route', picked.points, via)).toEqual({ length: 130_000, duration: 5400 });
    expect(outline('route', picked.points, via)).toEqual(via.line);
    expect(results('route', picked.points)).toEqual({});
  });

  it('keeps the road when the route is finished', () => {
    expect(finishRuler({ ...picked, via }).via).toEqual(via);
  });

  it('forgets the road when the points change', () => {
    expect(addPoint({ ...picked, via }, [2, 0]).via).toBeUndefined();
    expect(removeLastPoint({ ...picked, via }).via).toBeUndefined();
  });
});
