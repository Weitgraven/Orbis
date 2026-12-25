import type { Rgba } from '../kml/model';

export const css = ([r, g, b, a]: Rgba) => `rgba(${r},${g},${b},${a / 255})`;

const cache = new Map<string, string>();

/**
 * Our own pushpin, 64 px high with its point at the bottom centre. A data URL, not a canvas:
 * Cesium shares one texture per URL, but copies a canvas for every billboard that uses it.
 */
export function pin(color: Rgba) {
  const key = css(color);
  let url = cache.get(key);
  if (!url) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d')!;
    g.fillStyle = key;
    g.strokeStyle = 'rgba(0,0,0,0.6)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(32, 62);
    g.bezierCurveTo(28, 48, 12, 38, 12, 22);
    g.arc(32, 22, 20, Math.PI, 0);
    g.bezierCurveTo(52, 38, 36, 48, 32, 62);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath();
    g.arc(32, 22, 7, 0, Math.PI * 2);
    g.fill();
    cache.set(key, (url = canvas.toDataURL()));
  }
  return url;
}
