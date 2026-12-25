import { describe, expect, it } from 'vitest';
import { formatLatLon, parseCoordinates } from './coords';

describe('parseCoordinates', () => {
  it.each([
    ['52.0907, 5.1216', 52.0907, 5.1216],
    ['52.0907 5.1216', 52.0907, 5.1216],
    ['-33.9, 151.2', -33.9, 151.2],
    ['52.0907N 5.1216E', 52.0907, 5.1216],
    ['33.9 S, 70.6 W', -33.9, -70.6],
  ])('%s', (text, lat, lon) => expect(parseCoordinates(text)).toEqual({ lat, lon }));

  it.each(['Utrecht', '3512 JC', '95, 5', '52, 200', '52.1'])('rejects %s', (text) =>
    expect(parseCoordinates(text)).toBeUndefined(),
  );
});

describe('formatLatLon', () => {
  it('shows hemispheres', () => expect(formatLatLon(-33.9, 5.12163)).toBe('33.90000° S  5.12163° E'));
});
