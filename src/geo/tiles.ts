export interface Rect {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** Degrees covered by a Cesium geographic tile (2 x 1 tiles at level 0, y from the north). */
export function geographicRect(x: number, y: number, level: number): Rect {
  const size = 180 / 2 ** level;
  const west = -180 + x * size;
  const north = 90 - y * size;
  return { west, south: north - size, east: west + size, north };
}

export function mercatorPixel(lon: number, lat: number, zoom: number) {
  const n = 2 ** zoom;
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const fx = ((lon + 180) / 360) * n;
  const fy = ((1 - Math.asinh(Math.tan((clampedLat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const max = n * 256 - 1;
  const gx = Math.max(0, Math.min(max, Math.floor(fx * 256)));
  const gy = Math.max(0, Math.min(max, Math.floor(fy * 256)));
  return { tx: gx >> 8, ty: gy >> 8, px: gx & 255, py: gy & 255 };
}

/** The tiles needed to read any point of the rectangle, its edges included. */
export function mercatorRange(rect: Rect, zoom: number) {
  return { nw: mercatorPixel(rect.west, rect.north, zoom), se: mercatorPixel(rect.east, rect.south, zoom) };
}

export function decodeTerrarium(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}
