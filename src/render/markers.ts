import type { Vec2 } from '../kml/model';

/**
 * Orbis' own map markers. Each is drawn on a 64 by 64 field: a body that takes the chosen colour,
 * with a night blue rim and figure. The hot spot is the point that touches the ground (from the
 * bottom left, as KML counts).
 */
export interface Marker {
  name: string;
  body: string;
  figure: string;
  hotSpot: Vec2;
}

const spot = (x: number, y: number): Vec2 => ({ x, y, xunits: 'fraction', yunits: 'fraction' });
const DROP = 'M32 62C28 48 12 38 12 22a20 20 0 1 1 40 0c0 16-16 26-20 40z';
const drop = (name: string, figure: string): Marker => ({ name, body: DROP, figure, hotSpot: spot(0.5, 0.03) });

export const MARKERS: Marker[] = [
  drop('pin', 'M32 10l3.5 8.500L44 22l-8.500 3.500L32 34l-3.500-8.500L20 22l8.500-3.500z'),
  drop('home', 'M21 22l11-10 11 10h-3v10h-6v-7h-4v7h-6V22z'),
  drop('camera', 'M20 17h6l2-3h8l2 3h6v15H20zM32 20a4.500 4.500 0 1 0 0.100 0z'),
  drop('food', 'M24 12v7a3 3 0 0 0 2 2.800V32h3V21.800a3 3 0 0 0 2-2.800v-7h-2v6h-1v-6h-1v6h-1v-6zM38 12c-3 1-4 5-4 11h3v9h3V12z'),
  drop('mountain', 'M19 31l10-17 5 8 3-4 8 13z'),
  drop('parking', 'M25 11h9a7 7 0 0 1 0 14h-4v8h-5zM30 15.500v5h4a2.500 2.500 0 0 0 0-5z'),
  { name: 'dot', body: 'M32 14a18 18 0 1 0 0.100 0z', figure: 'M32 26a6 6 0 1 0 0.100 0z', hotSpot: spot(0.5, 0.5) },
  { name: 'diamond', body: 'M32 8l22 24-22 24-22-24z', figure: 'M32 25l6 7-6 7-6-7z', hotSpot: spot(0.5, 0.5) },
  { name: 'star', body: 'M32 6l7.500 16.500L58 25 44.500 37.500 48 56 32 47 16 56l3.500-18.500L6 25l18.500-2.500z', figure: 'M32 28a5 5 0 1 0 0.100 0z', hotSpot: spot(0.5, 0.5) },
  { name: 'flag', body: 'M14 8h38l-9 12 9 12H14z', figure: 'M10 4h5v58h-5z', hotSpot: spot(0.2, 0.03) },
];

export const markerFile = (name: string) => `orbis-${name}.png`;

/** Which of our markers an icon address is, if any. */
export function markerOf(href: string | undefined) {
  const name = /(?:^|\/)(?:\d+-)?orbis-([a-z]+)\.png$/.exec(href ?? '')?.[1];
  return MARKERS.find((m) => m.name === name)?.name;
}

/** A marker as a data URL. */
export function drawMarker(marker: Marker, fill: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const body = new Path2D(marker.body);
  g.lineJoin = 'round';
  g.strokeStyle = '#070f24';
  g.lineWidth = 4;
  g.fillStyle = fill;
  g.stroke(body);
  g.fill(body);
  g.fillStyle = '#070f24';
  g.fill(new Path2D(marker.figure), 'evenodd');
  return canvas.toDataURL();
}

export const dataUrlBytes = (url: string) => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
