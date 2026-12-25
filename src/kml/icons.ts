import type { Rgba } from './model';

const PUSHPINS: Record<string, Rgba> = {
  ylw: [255, 214, 10, 255],
  red: [255, 59, 48, 255],
  blue: [10, 132, 255, 255],
  grn: [48, 209, 88, 255],
  ltblu: [100, 210, 255, 255],
  pink: [255, 55, 95, 255],
  purple: [191, 90, 242, 255],
  wht: [255, 255, 255, 255],
};

export const isGoogleHost = (host: string) => /(^|\.)(google\.[a-z.]+|googleapis\.com|gstatic\.com|googleusercontent\.com)$/i.test(host);

/** Icons hosted by Google are never fetched; we draw a pin of our own in a similar colour. */
export function builtinIcon(href: string): Rgba | undefined {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return undefined;
  }
  if (!isGoogleHost(url.hostname)) return undefined;
  const pushpin = /\/([a-z]+)-pushpin\.png$/.exec(url.pathname)?.[1];
  return (pushpin && PUSHPINS[pushpin]) || PUSHPINS.ylw!;
}
