import type { Rgba } from '../kml/model';
import { drawMarker, MARKERS } from './markers';

export const css = ([r, g, b, a]: Rgba) => `rgba(${r},${g},${b},${a / 255})`;

const cache = new Map<string, string>();

/**
 * Our own drop pin, with its point at the bottom centre. A data URL, not a canvas:
 * Cesium shares one texture per URL, but copies a canvas for every billboard that uses it.
 */
export function pin(color: Rgba) {
  const key = css(color);
  let url = cache.get(key);
  if (!url) cache.set(key, (url = drawMarker(MARKERS[0]!, key)));
  return url;
}
