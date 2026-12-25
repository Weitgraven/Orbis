import type { Region } from './model';

/** `pixels` is the square root of the screen area the region covers, as KML defines it. */
export const regionActive = (region: Region, pixels: number) =>
  pixels >= region.minLodPixels && (region.maxLodPixels < 0 || pixels <= region.maxLodPixels);
