import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

const answer = (coordinates: unknown, properties: unknown) => ({ type: 'FeatureCollection', features: [{ geometry: { type: 'LineString', coordinates }, properties }] });

describe('route answer', () => {
  it('gives the line, the distance, the time and the directions', () => {
    const properties = {
      summary: { distance: 1453.2, duration: 1164.8 },
      segments: [{ steps: [{ distance: 1453.2, instruction: 'Head north on Domstraat', type: 11 }] }, { steps: [{ distance: 0, instruction: 'Arrive', type: 10 }] }],
    };
    expect(parseRoute(answer([[5.12, 52.09], [5.11, 52.089]], properties))).toEqual({
      line: [[5.12, 52.09], [5.11, 52.089]],
      distance: 1453.2,
      duration: 1164.8,
      steps: [{ text: 'Head north on Domstraat', distance: 1453.2 }, { text: 'Arrive', distance: 0 }],
    });
  });

  it('refuses an answer without a route, with the reason the server gives', () => {
    expect(() => parseRoute({ error: { code: 2010, message: 'Could not find routable point' } })).toThrow('Could not find routable point');
    expect(() => parseRoute(answer([['a', 2], [1, 2]], { summary: { distance: 1, duration: 1 } }))).toThrow();
    expect(() => parseRoute(answer([[5, 52], [6, 52]], { summary: {} }))).toThrow();
  });
});
