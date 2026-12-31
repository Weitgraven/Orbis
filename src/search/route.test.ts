import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

describe('route answer', () => {
  it('gives the line, the distance and the time', () => {
    const answer = { code: 'Ok', routes: [{ distance: 1453.2, duration: 1164.8, geometry: { coordinates: [[5.12, 52.09], [5.11, 52.089]] } }] };
    expect(parseRoute(answer)).toEqual({ line: [[5.12, 52.09], [5.11, 52.089]], distance: 1453.2, duration: 1164.8 });
  });

  it('refuses an answer without a route', () => {
    expect(() => parseRoute({ code: 'NoRoute' })).toThrow('NoRoute');
    expect(() => parseRoute({ code: 'Ok', routes: [{ distance: 1, duration: 1, geometry: { coordinates: [['a', 2], [1, 2]] } }] })).toThrow();
  });
});
